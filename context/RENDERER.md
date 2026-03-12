# Renderer (React UI)

## Overview

The renderer is a React 19 + Tailwind v4 app served by Vite (dev) or built to `dist/renderer/` (prod). It communicates with the Electron main process exclusively through `window.electronAPI`, which is exposed by the preload script via `contextBridge`.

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
  └── useAuth() -> { authenticated, checking, login }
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
│   ├── "Checking session..."   -- when checking === true
│   ├── "Connected" (green dot) -- when authenticated === true
│   └── "Login to Dice" button  -- when authenticated === false
│
└── Dashboard
    ├── Invoice Section
    │   ├── "Fetch Invoices" button
    │   ├── Auth warning (if not authenticated)
    │   ├── Error display (if fetchError)
    │   └── InvoiceTable (if invoices.length > 0)
    │       └── Paginated table (10/page)
    │           └── "View" button per row -> openWidgetPage
    │
    └── PendingInvoiceSection
        ├── Mode selector (radio: "Fetch All" | "Top N")
        ├── Count input (when mode === 'topN')
        ├── "Fetch Pending Invoices" button
        ├── Auth warning / Error display
        └── InvoiceTable (if invoices.length > 0)
```

## Components

### App.tsx
- Root layout component
- Uses `useAuth()` hook for authentication state
- Renders `Sidebar` + header + `Dashboard`
- Header shows auth status: checking -> connected -> login button

### Sidebar.tsx
- Fixed width sidebar (`w-60`)
- Dice "D" logo + brand name
- Nav links: Dashboard (active), Invoices, Widgets (static, no routing)
- Bottom: connection status indicator (green dot when authenticated, gray when not)
- Props: `{ authenticated: boolean }`

### Dashboard.tsx
- Main content area
- Uses `useWidgetAPI()` hook for widget state and actions
- Finds widgets by config id: `'invoice'` and `'pending-invoice'`
- **Invoice section**: Fetch button calls `runWidget('invoice')`, result stored in local `invoices` state, passed to `InvoiceTable`
- **View action**: Opens the base invoices page via `openWidgetPage('invoice', DICE_INVOICES_BASE, invoice.invoiceRef)`. The main process injects an auto-click script that finds the matching row by `invoiceRef` and clicks its View button (with pagination support).
- Props: `{ authenticated: boolean }`

### InvoiceTable.tsx
- Paginated table component, 10 items per page
- Columns: Invoice Ref, Business Name, Bill #, Date, Amount, Status, Actions
- Status badges with color mapping:
  - PENDING: yellow
  - SETTLEMENT PENDING: amber
  - POHOLD / REJECTED: red
  - APPROVED / PAID: green
  - Default: gray
- "View" button in Actions column calls `onView(invoice)`
- Pagination: Previous/Next + numbered page buttons with ellipsis
- Props: `{ invoices: Invoice[], onView: (invoice: Invoice) => void }`

### PendingInvoiceSection.tsx
- Self-contained section for pending invoices
- Mode selector: radio buttons for "Fetch All" vs "Top N"
- When "Top N" selected, shows count input (default 5, min 1)
- Fetch button calls `runWidget('pending-invoice', undefined, { mode, count })`
- Reuses `InvoiceTable` for display
- View action opens the base pending invoices page via `openWidgetPage('pending-invoice', DICE_PENDING_INVOICES_BASE, invoice.invoiceRef)`. Auto-click script finds and clicks the matching row.
- Props: `{ widgetName, widgetDescription, authenticated, runWidget, openWidgetPage }`

### WidgetCard.tsx (UNUSED)
- Generic card for any widget
- Shows: name, description, version, status badge, error message, result preview (JSON), Run button
- Status styles: idle (gray), running (amber), success (green), error (red)

### WidgetContainer.tsx (UNUSED)
- Grid of `WidgetCard`s (responsive: 1/2/3 columns)
- Empty state: "No widgets loaded" with instruction to add to `widgets/`

## Hooks

### useAuth()

**File**: `renderer/src/hooks/useAuth.ts`

**State**:
- `authenticated: boolean` (default `false`)
- `checking: boolean` (default `true`)

**On mount**:
1. Calls `window.electronAPI.checkAuth()` -> sets `authenticated` from result
2. Sets `checking = false` when done

**Event subscription**:
- Listens for `auth:loginComplete` via `window.electronAPI.onAuthEvent()`
- Updates `authenticated` when login completes

**Actions**:
- `login()`: Calls `window.electronAPI.login()` which opens the login window

**Returns**: `{ authenticated, checking, login }`

### useWidgetAPI()

**File**: `renderer/src/hooks/useWidgetAPI.ts`

**State**:
- `widgets: WidgetState[]` (array of `{ config, status, result, error }`)
- `loading: boolean` (default `true`)

**On mount**:
1. Calls `window.electronAPI.listWidgets()` -> creates `WidgetState[]` with `status: 'idle'`
2. Sets `loading = false` when done

**Event subscriptions**:
- `widget:taskComplete` -> updates widget status to `'success'` with result (currently never fired from main)
- `widget:error` -> updates widget status to `'error'` with message (currently never fired from main)

**Actions**:
- `runWidget(widgetId, action?, params?)`:
  1. Sets widget status to `'running'`
  2. Calls `window.electronAPI.runWidgetTask(widgetId, action, params)`
  3. On success: sets status `'success'`, stores result, returns data
  4. On error: sets status `'error'`, stores error message, re-throws
- `openWidgetPage(widgetId, url, autoClickInvoiceRef?)`: Calls `window.electronAPI.openWidgetPage(widgetId, url, autoClickInvoiceRef)`

**Returns**: `{ widgets, loading, runWidget, openWidgetPage }`

## Types (renderer/src/types/widget.ts)

```typescript
interface WidgetConfig {
  id: string;
  name: string;
  description: string;
  version: string;
}

interface WidgetResult {
  widgetId: string;
  data: unknown;
  timestamp: number;
}

type WidgetStatus = 'idle' | 'running' | 'success' | 'error';

interface WidgetState {
  config: WidgetConfig;
  status: WidgetStatus;
  result: WidgetResult | null;
  error: string | null;
}

interface Invoice {
  invoiceRef: string;
  businessName: string;
  billNumber: string;
  billDate: string;
  amount: string;
  category: string;
  service: string;
  status: string;
  poNumber: string;
  viewId: string | null;
}

interface ElectronAPI {
  login: () => Promise<{ success: boolean }>;
  checkAuth: () => Promise<{ authenticated: boolean }>;
  onAuthEvent: (channel: 'auth:loginComplete', callback: (data: unknown) => void) => () => void;
  runWidgetTask: (widgetId: string, action?: string, params?: Record<string, unknown>) => Promise<unknown>;
  openWidgetPage: (widgetId: string, url: string, autoClickInvoiceRef?: string) => Promise<{ success: boolean }>;
  fetchWidgetData: (widgetId: string, query?: Record<string, unknown>) => Promise<unknown>;
  listWidgets: () => Promise<WidgetConfig[]>;
  onWidgetEvent: (channel: 'widget:taskComplete' | 'widget:error' | 'widget:windowClosed', callback: (data: unknown) => void) => () => void;
}

// Global declaration
declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
```

**Note**: `WidgetConfig` is defined in both `renderer/src/types/widget.ts` and `main/widgetEngine.ts`. They have the same shape but are separate definitions (no shared import across the process boundary).

## Styling

- **Framework**: Tailwind CSS v4 via `@tailwindcss/vite` plugin
- **Import**: `@import "tailwindcss"` in `renderer/src/index.css`
- **Font**: Inter (loaded from Google Fonts in `index.html`)
- **Approach**: Utility classes only. No separate CSS files per component. No CSS modules.
- **Color palette**: Gray scale for layout, blue-600 for primary actions, status-specific colors for badges
- **No Tailwind config file**: Tailwind v4 uses the Vite plugin directly without a separate config

## Electron Bridge (window.electronAPI)

All communication between renderer and main process goes through `window.electronAPI`:

| Method | IPC Channel | Direction | Purpose |
|---|---|---|---|
| `login()` | `auth:login` | invoke | Open login window |
| `checkAuth()` | `auth:check` | invoke | Check session cookies |
| `onAuthEvent(channel, cb)` | `auth:loginComplete` | listen | Receive login success event |
| `runWidgetTask(id, action, params)` | `widget:run` | invoke | Execute a widget task |
| `openWidgetPage(id, url, autoClickInvoiceRef?)` | `widget:openPage` | invoke | Open a Dice page in new window; optionally auto-click a specific invoice row |
| `fetchWidgetData(id, query)` | `widget:fetchData` | invoke | Run extractor in open widget window |
| `listWidgets()` | `widget:list` | invoke | Get all loaded widget configs |
| `onWidgetEvent(channel, cb)` | various | listen | Receive widget events (taskComplete, error, windowClosed) |

Every `on*` method returns an unsubscribe function `() => void` for cleanup in `useEffect`.

## Build Config

- **Vite root**: `renderer/`
- **Path alias**: `@` -> `renderer/src` (configured in both `vite.config.ts` and `tsconfig.renderer.json`)
- **Dev server**: Port 5173, strict port
- **Build output**: `dist/renderer/`
- **Plugins**: `@vitejs/plugin-react`, `@tailwindcss/vite`
