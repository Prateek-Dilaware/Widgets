# File Map

Every source file in the project with its purpose and key exports.

## Root

| File | Purpose | Key Exports |
| --- | --- | --- |
| `index.js` | Entry point. Loads `tsx` runtime then main process. | -- |
| `package.json` | Metadata, scripts, and dependencies (Electron ^40.7.0, React ^19.2.4). | -- |
| `tsconfig.json` | TS config for main process and shared modules (Target ES2022, CommonJS). | -- |
| `vite.config.ts` | Vite config for React renderer; includes Tailwind CSS v4 plugin. | -- |

## main/

| File | Purpose | Key Exports |
| --- | --- | --- |
| `main.ts` | Orchestrator. Initializes widgets, IPC handlers, and the main window. | -- |
| `widgetEngine.ts` | Registry and runtime. Loads widgets and provides `run`, `openPage` (with auto-click pagination), and `fetchData`. | `loadWidgets`, `run`, `openPage` |
| `apiService.ts` | **(New)** Bridge for Heimdall API calls (decline, revert workflow) and background ID resolution using hidden windows. | `declineInvoice`, `getInvoiceFlowStages`, `resolveInvoiceIdByRef` |
| `ipcRouter.ts` | Centralized IPC registration. Maps renderer channels to widgetEngine and apiService methods. | `registerIpcHandlers` |
| `windowManager.ts` | Lifecycle management for Main, Login, Scraping, and Widget windows. Handles auth cookie checks. | `createMainWindow`, `checkAuth`, `createScrapingWindow` |

## renderer/src/components/

| File | Purpose | Props |
| --- | --- | --- |
| `Dashboard.tsx` | Main content layout. Houses Invoice and Pending Invoice sections. | `{ authenticated: boolean }` |
| `InvoiceTable.tsx` | Paginated table (10 per page) with status badges and action menus. | `{ invoices: Invoice[], onView: (invoice) => void }` |
| `ActionMenu.tsx` | **(New)** Dropdown for row actions like "View", "Decline", and "Revert to Workflow". | `{ onAction: (action) => void }` |
| `DeclineModal.tsx` | **(New)** Form to submit a decline remark for an invoice. | `{ isOpen, onSubmit, onClose }` |
| `RevertWorkflowModal.tsx` | **(New)** Selection UI for workflow stages and remarks during revert. | `{ isOpen, stages, onSubmit, onClose }` |
| `InvoicePreviewModal.tsx` | **(New)** Modal that renders extracted invoice detail data. | `{ isOpen, data, onClose }` |

## renderer/src/hooks/

| File | Purpose | Returns |
| --- | --- | --- |
| `useAuth.ts` | Manages auth state and subscribes to `auth:loginComplete` events. | `{ authenticated, login }` |
| `useWidgetAPI.ts` | Manages widget list state and exposes `runWidget` and `openWidgetPage`. | `{ widgets, loading, runWidget }` |

## widgets/

### widgets/invoice/

| File | Purpose |
| --- | --- |
| `task.ts` | Supports both table list extraction and a `detailMode` that targets specific invoice IDs. |
| `extractor.ts` | Scrapes 10-column table data using 5 identification strategies and React Fiber tree fallback. |
| `detailExtractor.ts` | **(New)** Scrapes deep data (timeline, amount details) from the individual invoice view page. |

### widgets/pending-invoice/

| File | Purpose |
| --- | --- |
| `task.ts` | Handles pagination for "All" or "Top N" modes. Now supports `detailMode` by calling the invoice widget's detail extractor. |
| `extractor.ts` | Standard table extractor for the pending invoices view. |

## automation/ & extraction/

| File | Purpose | Key Exports |
| --- | --- | --- |
| `scriptRunner.ts` | Wrapper for `executeJavaScript` with helpers for clicks and input filling. | `executeScript`, `clickElement` |
| `domExtractor.ts` | **UNUSED.** Generic helpers for future DOM extraction needs. | `extractTableData` |

## Build Output (dist/)

| Path | Source / Purpose |
| --- | --- |
| `dist/preload.js` | Built from `preload/preload.ts` via esbuild; exposes `window.electronAPI`. |
| `dist/renderer/` | Built from `renderer/` via Vite. |