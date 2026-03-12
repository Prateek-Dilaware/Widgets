# Architecture

## Layer Diagram

```
+-----------------------------------------------------------------------+
|  ELECTRON MAIN PROCESS  (Node.js + tsx runtime)                       |
|                                                                       |
|  main/main.ts          -- orchestrator: init widgets, IPC, window     |
|  main/widgetEngine.ts  -- widget registry, loading, run/open/fetch    |
|  main/ipcRouter.ts     -- centralized ipcMain.handle() registrations  |
|  main/windowManager.ts -- creates/manages 4 window types              |
|                                                                       |
|  automation/scriptRunner.ts  -- executeJavaScript wrapper             |
|  extraction/domExtractor.ts  -- generic DOM helpers (currently unused)|
|  utils/logger.ts             -- colored console logger                |
+-----------------------------------------------------------------------+
        |  contextBridge (preload/preload.ts)
        |  exposes window.electronAPI
        v
+-----------------------------------------------------------------------+
|  RENDERER  (Vite + React + Tailwind)                                  |
|                                                                       |
|  App.tsx -> Sidebar + Header + Dashboard                              |
|  hooks/useAuth.ts      -- auth state + login trigger                  |
|  hooks/useWidgetAPI.ts -- widget state + run/open actions             |
|  types/widget.ts       -- shared TypeScript interfaces                |
+-----------------------------------------------------------------------+
```

## IPC Channels

### Renderer -> Main (ipcRenderer.invoke / ipcMain.handle)

| Channel | Payload | Returns | Handler |
|---|---|---|---|
| `auth:login` | none | `{ success: boolean }` | `createLoginWindow()` |
| `auth:check` | none | `{ authenticated: boolean }` | `checkAuth()` -- checks Dice session cookies |
| `widget:run` | `{ widgetId, action?, params? }` | `unknown` (typically `Invoice[]`) | `widgetEngine.run()` -> `task.execute()` |
| `widget:openPage` | `{ widgetId, url, autoClickInvoiceRef? }` | `{ success: boolean }` | `widgetEngine.openPage()` -> `createWidgetWindow()` + optional auto-click script |
| `widget:fetchData` | `{ widgetId, query? }` | `unknown` | `widgetEngine.fetchData()` -> runs extractor in open widget window |
| `widget:list` | none | `WidgetConfig[]` | `widgetEngine.listWidgets()` |

### Main -> Renderer (webContents.send / ipcRenderer.on)

| Channel | Payload | When Sent |
|---|---|---|
| `auth:loginComplete` | `{ authenticated: true }` | Login window navigates to `/app/` or `/app` |
| `widget:windowClosed` | `{ widgetId }` | A managed widget window is closed |
| `widget:taskComplete` | -- | **Never sent** (subscribed in renderer but unused) |
| `widget:error` | -- | **Never sent** (subscribed in renderer but unused) |

## Data Flow: Running a Widget Task

```
Renderer (Dashboard)                     Main Process
       |                                      |
       |-- ipcRenderer.invoke('widget:run',   |
       |   { widgetId: 'invoice' })           |
       |------------------------------------>>|
       |                                      |
       |                          ipcRouter handles 'widget:run'
       |                          widgetEngine.run(payload)
       |                                      |
       |                          widget.task.execute(context, params)
       |                                      |
       |                          1. context.openWindow(url)
       |                             -> createScrapingWindow(url)
       |                             -> BrowserWindow loads Dice page
       |                                      |
       |                          2. waitForTable(context, win)
       |                             -> polls DOM until <table> has rows
       |                                      |
       |                          3. context.executeScript(win, extractor.script)
       |                             -> win.webContents.executeJavaScript(script)
       |                             -> returns Invoice[] from DOM
       |                                      |
       |                          4. context.closeWindow(win)
       |                                      |
       |<<------------------------------------|
       |   returns Invoice[]                  |
       |                                      |
       setInvoices(result)
       InvoiceTable renders data
```

## Data Flow: Viewing an Invoice (Auto-Click)

When the user clicks "View" on a row, the renderer passes the invoice's `invoiceRef` string (not a `_id` URL) to the main process. The widget engine opens a widget window to the base page and injects a script that searches for the matching row and clicks it.

```
Renderer (Dashboard)                     Main Process
       |                                      |
       |-- openWidgetPage('invoice',          |
       |   DICE_INVOICES_BASE,                |
       |   invoice.invoiceRef)                |
       |------------------------------------>>|
       |                                      |
       |                          ipcRouter handles 'widget:openPage'
       |                          widgetEngine.openPage(payload)
       |                                      |
       |                          1. createWidgetWindow(widgetId, url)
       |                             -> BrowserWindow loads base invoices page
       |                                      |
       |                          2. if autoClickInvoiceRef provided:
       |                             win.webContents.on('did-finish-load')
       |                             -> injects auto-click script
       |                                      |
       |                          Auto-click script (runs in page):
       |                            a. waitForTableThenSearch()
       |                               -> polls until <table> has rows
       |                            b. findRowAndClick()
       |                               -> scans rows for matching invoiceRef
       |                               -> clicks View button if found
       |                            c. if not found, tryNextPage()
       |                               -> clicks next pagination button
       |                               -> waits for page change
       |                               -> repeats search on new page
       |                                      |
       |<<------------------------------------|
       |   returns { success: true }          |
```

## Window Types

The app manages 4 types of BrowserWindows, all created through `windowManager.ts`:

### 1. Main Window (`createMainWindow`)
- **Size**: 1200x800
- **Content**: React dashboard (Vite dev server at `localhost:5173` in dev, `dist/renderer/index.html` in prod)
- **Preload**: `dist/preload.js` (contextBridge)
- **Singleton**: Stored in `mainWindowRef`

### 2. Login Window (`createLoginWindow`)
- **Size**: 1024x768
- **Content**: Loads `https://corporate.dice.tech` (the Dice login page)
- **No preload**: Direct web page, no bridge needed
- **Behavior**: Monitors navigation events. When URL contains `/app/` or `/app`, it sends `auth:loginComplete` to main window and closes itself. Both `did-navigate` and `did-navigate-in-page` are watched to catch SPA-style navigation.

### 3. Scraping Window (`createScrapingWindow`)
- **Size**: 1280x900
- **Content**: Any URL (passed by widget tasks)
- **Shown**: `show: true` (visible during scraping)
- **Lifecycle**: Created by widget tasks via `context.openWindow()`, closed by `context.closeWindow()` after extraction. Returns a Promise that resolves on `did-finish-load`.

### 4. Widget Window (`createWidgetWindow`)
- **Size**: 1024x768
- **Content**: Dice page URL (e.g., invoice list page)
- **Tracked**: Stored in `managedWindows` Map by `widgetId`
- **Purpose**: User-facing window opened when "View" is clicked in the dashboard. Sends `widget:windowClosed` when closed.
- **Auto-click**: When `autoClickInvoiceRef` is provided in the `openPage` payload, the widget engine injects a script on `did-finish-load` that searches the table for the matching invoice ref and clicks its View button. The script supports pagination -- if the row is not found on the current page, it navigates through subsequent pages.

## Authentication Flow

```
1. User clicks "Login to Dice" in header
2. Renderer calls window.electronAPI.login()
3. ipcRouter handles 'auth:login' -> createLoginWindow()
4. Login window loads https://corporate.dice.tech
5. User logs in manually on the Dice website
6. Dice SPA navigates to /app/... after successful login
7. windowManager detects URL change via did-navigate / did-navigate-in-page
8. Sends 'auth:loginComplete' to main window, closes login window
9. Renderer useAuth hook receives event, sets authenticated = true
10. Auth check: session.defaultSession.cookies.get({ url: DICE_BASE_URL })
    Looks for cookies with names containing 'token', 'session', or 'auth'
```

## Module Dependency Graph

```
main/main.ts
  ├── main/windowManager.ts    (createMainWindow)
  ├── main/ipcRouter.ts        (registerIpcHandlers)
  ├── main/widgetEngine.ts     (loadWidgets)
  └── utils/logger.ts          (createLogger)

main/ipcRouter.ts
  ├── main/widgetEngine.ts     (run, openPage, fetchData, listWidgets)
  ├── main/windowManager.ts    (createLoginWindow, checkAuth)
  └── utils/logger.ts

main/widgetEngine.ts
  ├── main/windowManager.ts    (createWidgetWindow, getWidgetWindow, createScrapingWindow, getMainWindowRef)
  ├── automation/scriptRunner.ts (executeScript)
  ├── utils/logger.ts
  └── widgets/*/               (dynamically loaded via require())

automation/scriptRunner.ts
  └── utils/logger.ts

extraction/domExtractor.ts     (NOT USED by any module)
  └── automation/scriptRunner.ts

widgets/*/task.ts
  └── main/widgetEngine.ts     (WidgetContext type)

widgets/*/config.ts
  └── main/widgetEngine.ts     (WidgetConfig type)
```

## Security Model

- `contextIsolation: true` on all windows
- `nodeIntegration: false` on all windows
- `sandbox: false` (needed for preload to access Node APIs)
- Renderer communicates only through `window.electronAPI` exposed via `contextBridge`
- No remote module usage
- Auth relies on Electron's built-in session/cookie management
