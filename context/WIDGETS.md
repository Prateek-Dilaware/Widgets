# Renderer (React UI)

## Overview

The renderer is a React 19 + Tailwind v4 app served by Vite (dev) or built to `dist/renderer/` (prod). It communicates with the Electron main process exclusively through `window.electronAPI`, which is exposed by the preload script via `contextBridge`. The UI now supports both read operations (DOM scraping) and write operations (Heimdall API mutations) via these bridge methods.

## Entry Flow

```
renderer/index.html
  └── loads Google Fonts (Inter)
  └── <div id="root">
  └── <script type="module" src="/src/main.tsx">

renderer/src/main.tsx
  └── ReactDOM.createRoot(#root)
  └── <React.StrictMode>
        └── <App />

renderer/src/App.tsx
  └── useAuth() -> { authenticated, login }
  └── <div class="flex min-h-screen">
        ├── <Sidebar authenticated={authenticated} />
        └── <div class="flex flex-1 flex-col">
              ├── <header> (auth status / login button)
              └── <main>
                    └── <Dashboard authenticated={authenticated} />

```

## Component Tree

```
App
├── Sidebar                     -- left nav bar, connection status
│
├── Header                      -- inline in App.tsx
│   ├── "Connected" (green dot) -- when authenticated === true
│   └── "Login to Dice" button  -- when authenticated === false
│
└── Dashboard
    ├── Invoice Section
    │   ├── "Fetch Invoices" button
    │   └── InvoiceTable
    │       └── Paginated table (10/page)
    │           └── ActionMenu per row -> (View, Quick View, Decline, Revert)
    │
    ├── PendingInvoiceSection
    │   ├── Mode selector (radio: "Fetch All" | "Top N")
    │   ├── Count input (when mode === 'topN')
    │   ├── "Fetch Pending Invoices" button
    │   └── InvoiceTable
    │       └── ActionMenu per row
    │
    ├── InvoicePreviewModal     -- Shows scraped detail data (Quick View)
    ├── DeclineModal            -- Form to decline an invoice
    └── RevertWorkflowModal     -- Form to fetch stages and revert an invoice

```

## Components

### App.tsx & Sidebar.tsx

* **App**: Root layout component using flexbox. Uses `useAuth()` hook.
* **Sidebar**: Fixed width (`w-60`), Dice branding, connection status indicator (green dot when authenticated).

### Dashboard.tsx

* Main content area orchestrating state for both standard and pending invoices.
* Manages the visibility and state of the newly introduced action modals (`DeclineModal`, `RevertWorkflowModal`, `InvoicePreviewModal`).
* Uses `useWidgetAPI()` to run extraction tasks and interact with the main process.

### InvoiceTable.tsx & ActionMenu.tsx

* **InvoiceTable**: Paginated table component (10 items/page). Displays status badges (PENDING: yellow, APPROVED: green, REJECTED: red, etc.).
* **ActionMenu**: Replaces the single "View" button. A dropdown menu offering:
* **View**: Opens the Dice page in a new window via auto-click.
* **Quick View**: Runs a background detail-extraction task and shows the result in `InvoicePreviewModal`.
* **Decline**: Opens `DeclineModal`.
* **Revert to Workflow**: Opens `RevertWorkflowModal`.



### Modals (New)

* **InvoicePreviewModal**: Renders a structured view of the deep data scraped via `detailExtractor`.
* **DeclineModal**: Prompts the user for a remark, then calls `window.electronAPI.declineInvoice()`.
* **RevertWorkflowModal**: First fetches available workflow stages via `getInvoiceFlowStages()`, allows the user to select one and add remarks, then calls `revertToWorkflow()`.

### PendingInvoiceSection.tsx

* Self-contained section for pending invoices with a Mode selector ("Fetch All" vs "Top N").
* Reuses `InvoiceTable` and integrates with the same modal components for row actions.

## Hooks

### useAuth()

* Manages `authenticated` state. Checks session cookies on mount and listens for `auth:loginComplete`.

### useWidgetAPI()

* Manages widget list state.
* `runWidget(widgetId, action?, params?)`: Executes a widget task. Now heavily used with `params: { viewId: string }` to trigger the "detail mode" scraping for Quick Views.
* `openWidgetPage`: Opens visible managed windows for user interaction.

## Types (renderer/src/types/widget.ts)

*Note: The `ElectronAPI` interface has been expanded to support Heimdall API calls.*

```typescript
// ... (WidgetConfig, WidgetResult, WidgetState, Invoice remain the same) ...

interface FlowStage {
  id: string;
  name: string;
}

interface ElectronAPI {
  // Auth
  login: () => Promise<{ success: boolean }>;
  checkAuth: () => Promise<{ authenticated: boolean }>;
  onAuthEvent: (channel: 'auth:loginComplete', callback: (data: unknown) => void) => () => void;
  
  // Widgets / Scraping
  runWidgetTask: (widgetId: string, action?: string, params?: Record<string, unknown>) => Promise<unknown>;
  openWidgetPage: (widgetId: string, url: string, autoClickInvoiceRef?: string) => Promise<{ success: boolean }>;
  fetchWidgetData: (widgetId: string, query?: Record<string, unknown>) => Promise<unknown>;
  listWidgets: () => Promise<WidgetConfig[]>;
  onWidgetEvent: (channel: string, callback: (data: unknown) => void) => () => void;

  // Heimdall API Actions (New)
  declineInvoice: (invoiceId: string, remark: string) => Promise<unknown>;
  getInvoiceFlowStages: (invoiceId: string) => Promise<FlowStage[]>;
  revertToWorkflow: (invoiceId: string, stage: string, remarks: string) => Promise<unknown>;
  resolveInvoiceIdByRef: (invoiceRef: string) => Promise<string>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

```

## Electron Bridge (window.electronAPI)

| Method | IPC Channel | Direction | Purpose |
| --- | --- | --- | --- |
| `login()` | `auth:login` | invoke | Open login window |
| `checkAuth()` | `auth:check` | invoke | Check session cookies |
| `runWidgetTask(...)` | `widget:run` | invoke | Execute a widget task (list or detail mode) |
| `openWidgetPage(...)` | `widget:openPage` | invoke | Open a Dice page and optionally auto-click a row |
| `declineInvoice(...)` | `invoice:decline` | invoke | Call Heimdall API to decline an invoice |
| `getInvoiceFlowStages(...)` | `invoice:getFlowStages` | invoke | Call Heimdall API to get workflow stages |
| `revertToWorkflow(...)` | `invoice:revertToWorkflow` | invoke | Call Heimdall API to change invoice stage |
| `resolveInvoiceIdByRef(...)` | `invoice:resolveIdByRef` | invoke | Silently resolve a ref string to a numeric ID |

## Styling & Build Config

* **Framework**: Tailwind CSS v4 via `@tailwindcss/vite` plugin (no config file needed).
* **Vite path alias**: `@` -> `renderer/src`.
* **Build output**: `dist/renderer/`.