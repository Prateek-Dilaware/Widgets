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
|  main/apiService.ts    -- backend bridge (Heimdall API + ID resolver) |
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
| --- | --- | --- | --- |
| `auth:login` | none | `{ success: boolean }` | `createLoginWindow()` |
| `auth:check` | none | `{ authenticated: boolean }` | `checkAuth()` -- checks Dice session cookies |
| `widget:run` | `{ widgetId, action?, params? }` | `unknown` (typically `Invoice[]`) | `widgetEngine.run()` -> `task.execute()` |
| `widget:openPage` | `{ widgetId, url, autoClickInvoiceRef? }` | `{ success: boolean }` | `widgetEngine.openPage()` -> `createWidgetWindow()` + auto-click script |
| `widget:fetchData` | `{ widgetId, query? }` | `unknown` | `widgetEngine.fetchData()` -> runs extractor in open widget window |
| `widget:list` | none | `WidgetConfig[]` | `widgetEngine.listWidgets()` |
| `invoice:decline` | `{ invoiceId, remark }` | `unknown` | `apiService.declineInvoice()` |
| `invoice:getFlowStages` | `{ invoiceId }` | `FlowStage[]` | `apiService.getInvoiceFlowStages()` |
| `invoice:revertToWorkflow` | `{ invoiceId, stage, remarks }` | `unknown` | `apiService.revertToWorkflow()` |
| `invoice:resolveIdByRef` | `{ invoiceRef }` | `string` (internal ID) | `apiService.resolveInvoiceIdByRef()` |

### Main -> Renderer (webContents.send / ipcRenderer.on)

| Channel | Payload | When Sent |
| --- | --- | --- |
| `auth:loginComplete` | `{ authenticated: true }` | Login window navigates to `/app/` or `/app` |
| `widget:windowClosed` | `{ widgetId }` | A managed widget window is closed |
| `widget:taskComplete` | -- | **Never sent** (subscribed in renderer but unused) |
| `widget:error` | -- | **Never sent** (subscribed in renderer but unused) |

## Data Flow: ID Resolution vs. Auto-Click

The app uses two different strategies for interacting with specific invoices:

1. **Auto-Click (User Facing)**: Used when the user clicks "View" in the Dashboard. `widgetEngine.openPage` creates a visible window and injects a script to find and click the row by `invoiceRef`.
2. **ID Resolution (Background)**: Used when the app needs an internal ID for API calls (e.g., reverting workflow). `apiService.resolveInvoiceIdByRef` opens a hidden window, performs the same paginated search/click, but monitors navigation events to capture the numeric `_id` from the resulting URL.

## Window Types

The app manages 4 types of BrowserWindows through `windowManager.ts`:

### 1. Main Window (`createMainWindow`)

* **Size**: 1200x800
* **Content**: React dashboard (Vite dev server or `index.html`)
* **Preload**: `dist/preload.js` (contextBridge)

### 2. Login Window (`createLoginWindow`)

* **Size**: 1024x768
* **Behavior**: Detects successful login via URL navigation to `/app` and sends `auth:loginComplete`.

### 3. Scraping Window (`createScrapingWindow`)

* **Size**: 1280x900
* **Lifecycle**: Temporary window created by widget tasks or `apiService` for background data extraction.

### 4. Widget Window (`createWidgetWindow`)

* **Size**: 1024x768
* **Tracked**: Stored in `managedWindows` Map. Supports automated row-clicking and pagination via injected scripts.

## Module Dependency Graph

```
main/main.ts
  ├── main/windowManager.ts
  ├── main/ipcRouter.ts
  ├── main/widgetEngine.ts
  └── utils/logger.ts

main/ipcRouter.ts
  ├── main/widgetEngine.ts
  ├── main/windowManager.ts
  ├── main/apiService.ts       (Invokes background API/ID resolution)
  └── utils/logger.ts

main/apiService.ts             (New)
  ├── main/windowManager.ts    (Uses hidden windows for resolution)
  └── utils/logger.ts

main/widgetEngine.ts
  ├── main/windowManager.ts
  ├── automation/scriptRunner.ts
  └── widgets/*/               (Loaded via require())

```

## Security Model

* `contextIsolation: true` and `nodeIntegration: false` on all windows.
* Renderer communicates ONLY through `window.electronAPI`.
* Authentication uses a combination of Electron session cookies and `localStorage.getItem('embedToken')` retrieved from the Dice domain to authorize background `fetch` requests to the Heimdall API.