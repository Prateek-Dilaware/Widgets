# File Map

Every source file in the project with its purpose and key exports.

## Root

| File | Lines | Purpose | Key Exports |
|---|---|---|---|
| `index.js` | 2 | Entry point. Loads tsx runtime then main process. | -- |
| `package.json` | 37 | Package metadata, scripts, dependencies. | -- |
| `tsconfig.json` | 16 | TypeScript config for main/preload/widgets/automation/extraction/utils. Target ES2022, CommonJS. | -- |
| `tsconfig.renderer.json` | -- | TypeScript config for React renderer. Target ESNext, react-jsx. Path alias `@` -> `renderer/src`. | -- |
| `vite.config.ts` | 22 | Vite config. Root: `renderer/`. Plugins: React, Tailwind. Port 5173. Build output: `dist/renderer/`. | -- |

## main/

| File | Lines | Purpose | Key Exports |
|---|---|---|---|
| `main.ts` | 35 | App orchestrator. Initializes widgets, IPC, and main window on `app.whenReady`. | -- (side effects only) |
| `widgetEngine.ts` | ~180 | Widget registry and runtime. Loads widgets from disk, provides run/openPage/fetchData. `openPage` supports `autoClickInvoiceRef` -- injects a script that searches the table (with pagination) for a matching invoice ref and clicks its View button. | `WidgetConfig`, `WidgetContext`, `WidgetModule` (interfaces); `loadWidgets()`, `listWidgets()`, `run()`, `openPage()`, `fetchData()` |
| `ipcRouter.ts` | 67 | Centralized IPC handler registration. Maps channels to widgetEngine/windowManager calls. | `registerIpcHandlers()` |
| `windowManager.ts` | 170 | Window lifecycle management. Creates/tracks 4 window types. Auth check via cookies. | `createMainWindow()`, `createLoginWindow()`, `createScrapingWindow()`, `createWidgetWindow()`, `getWidgetWindow()`, `closeWidgetWindow()`, `getAllWidgetWindows()`, `getMainWindowRef()`, `checkAuth()` |

## preload/

| File | Lines | Purpose | Key Exports |
|---|---|---|---|
| `preload.ts` | 42 | Context bridge. Exposes `window.electronAPI` with auth and widget methods. `openWidgetPage` accepts optional `autoClickInvoiceRef` 3rd param. Bundled to `dist/preload.js` via esbuild. | `window.electronAPI` (via contextBridge) |

## renderer/

| File | Lines | Purpose |
|---|---|---|
| `index.html` | -- | HTML shell with `#root` div. Loads Google Fonts (Inter). |
| `src/main.tsx` | 11 | React entry point. `createRoot` renders `<App />` in StrictMode. |
| `src/index.css` | ~10 | Global styles. `@import "tailwindcss"`. Sets Inter font, base colors, font smoothing. |
| `src/App.tsx` | 40 | Root layout. Flex row: `<Sidebar>` + header (auth status) + `<Dashboard>`. |

### renderer/src/components/

| File | Lines | Purpose | Props |
|---|---|---|---|
| `Dashboard.tsx` | ~110 | Main content area. Invoice section + Pending invoice section. View action passes `invoice.invoiceRef` to `openWidgetPage` for auto-click navigation. | `{ authenticated: boolean }` |
| `Sidebar.tsx` | 57 | Left sidebar. Dice branding, nav links (Dashboard, Invoices, Widgets), connection status indicator. | `{ authenticated: boolean }` |
| `InvoiceTable.tsx` | 145 | Paginated table for invoices. 10 per page. Columns: Invoice Ref, Business Name, Bill #, Date, Amount, Status, Actions. Status badges with color coding. | `{ invoices: Invoice[], onView: (invoice) => void }` |
| `PendingInvoiceSection.tsx` | ~145 | Pending invoice controls + table. Mode selector (All vs Top N), count input, fetch button. View action passes `invoice.invoiceRef` for auto-click. Reuses `InvoiceTable`. | `{ widgetName, widgetDescription, authenticated, runWidget, openWidgetPage }` |
| `WidgetCard.tsx` | 53 | **UNUSED.** Generic card displaying a single widget with status badge, error/result, and Run button. | `{ widget: WidgetState, onRun: (widgetId) => void }` |
| `WidgetContainer.tsx` | 29 | **UNUSED.** Grid of `WidgetCard`s with empty state. | `{ widgets: WidgetState[], onRunWidget: (widgetId) => void }` |

### renderer/src/hooks/

| File | Lines | Purpose | Returns |
|---|---|---|---|
| `useAuth.ts` | 43 | Auth state management. Checks auth on mount, subscribes to `auth:loginComplete`, provides login function. | `{ authenticated, checking, login }` |
| `useWidgetAPI.ts` | ~105 | Widget state management. Fetches widget list on mount, subscribes to widget events, provides run/open functions. `openWidgetPage` accepts optional `autoClickInvoiceRef`. | `{ widgets, loading, runWidget, openWidgetPage }` |

### renderer/src/types/

| File | Lines | Purpose | Key Exports |
|---|---|---|---|
| `widget.ts` | 65 | Shared TypeScript interfaces for the renderer. Also declares `window.electronAPI` globally. | `WidgetConfig`, `WidgetResult`, `WidgetStatus`, `WidgetState`, `Invoice`, `ElectronAPI` |

## widgets/

### widgets/example/

| File | Lines | Purpose |
|---|---|---|
| `config.ts` | 10 | Config: `id: 'example'`, `name: 'Example Widget'` |
| `task.ts` | 9 | Returns static object `{ message, timestamp, params }`. No browser interaction. |
| `extractor.ts` | 10 | Returns `{ title, url, timestamp }` from page. Not used by task. |

### widgets/invoice/

| File | Lines | Purpose |
|---|---|---|
| `config.ts` | 10 | Config: `id: 'invoice'`, `name: 'Invoice Manager'` |
| `task.ts` | 50 | Opens `/app/invoices`, waits for table, runs extractor, returns results. |
| `extractor.ts` | 106 | Extracts invoice data from 10-column table. 5 viewId extraction strategies + React fiber fallback. |

### widgets/pending-invoice/

| File | Lines | Purpose |
|---|---|---|
| `config.ts` | 10 | Config: `id: 'pending-invoice'`, `name: 'Pending Invoice Manager'` |
| `task.ts` | 170 | Opens `/app/invoices/pending`, handles pagination, supports `mode` ('all'/'topN') and `count` params. |
| `extractor.ts` | 101 | Same structure as invoice extractor. Extracts pending invoice data from 10-column table. |

## automation/

| File | Lines | Purpose | Key Exports |
|---|---|---|---|
| `scriptRunner.ts` | 47 | Wrapper around `win.webContents.executeJavaScript()`. Also provides `navigateTo`, `clickElement`, `fillInput` helpers. | `executeScript()`, `navigateTo()`, `clickElement()`, `fillInput()` |

## extraction/

| File | Lines | Purpose | Key Exports |
|---|---|---|---|
| `domExtractor.ts` | 47 | **UNUSED.** Generic DOM extraction helpers: table data, page meta, element text. Could be useful for future widgets. | `extractTableData()`, `extractPageMeta()`, `extractElementText()` |

## utils/

| File | Lines | Purpose | Key Exports |
|---|---|---|---|
| `logger.ts` | 28 | Colored console logger with timestamps. Tags: Main, WidgetEngine, IpcRouter, WindowManager, ScriptRunner. | `createLogger(tag)` |

## dom-context/

Reference-only HTML/JSON snapshots of Dice pages. **Not loaded at runtime.** Used as developer documentation for writing extractors.

| File | Source URL | Content |
|---|---|---|
| `invoice_page_dom.html` | `/app/invoices` | Main invoices list page structure |
| `pending_invoices.html` | `/app/invoices/pending` | Pending invoices list page structure |
| `View_invoice.html` | `/app/invoices?_id=1906476` | Invoice detail view structure |
| `View_pending_invoice.html` | `/app/invoices/pending?_id=1903289` | Pending invoice detail view structure |
| `invoice_timeline.html` | `/app/invoices?_id=1968924` | Invoice with timeline context |

Each file contains: `url`, `title`, `tables[]` (selector, headers, sampleRows), `buttons[]`, `inputs[]`, `forms[]`, `links[]`, `apiCalls[]`.

## prompt/

Architecture and setup documentation (developer reference).

| File | Purpose |
|---|---|
| `Architecture_rule.md` | Design principles: single responsibility, widget isolation, centralized IPC, no DOM from main. |
| `setup_project.md` | Setup guide: tech stack, layer descriptions, IPC channels, target structure, commands. |

## Build Output (dist/)

| Path | Source |
|---|---|
| `dist/preload.js` | Built from `preload/preload.ts` via esbuild |
| `dist/renderer/` | Built from `renderer/` via Vite |
| `dist/main/` | TypeScript `outDir` (not currently used since main runs via tsx) |
