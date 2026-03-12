# Project Overview

## What Is This

Electron desktop app that scrapes invoice data from `https://corporate.dice.tech` via a plugin-based **widget system** and displays the data in a React dashboard. The app reads data by opening hidden BrowserWindows to navigate Dice pages and injecting JavaScript extractors. Additionally, it interacts directly with the **Heimdall backend API** to perform invoice workflow actions (like declining or reverting) using authorization tokens extracted from the user's active session.

## Tech Stack

| Layer | Technology | Version |
| --- | --- | --- |
| Desktop runtime | Electron | ^40.7.0 |
| Frontend framework | React | ^19.2.4 |
| Frontend bundler | Vite | ^7.3.1 |
| CSS | Tailwind CSS v4 | ^4.2.1 |
| Language | TypeScript | ^5.9.3 |
| Preload bundler | esbuild | ^0.27.3 |
| Main process runner | tsx (runtime TS) | ^4.21.0 |
| Module system | CommonJS (main), ESNext (renderer) | -- |

## NPM Scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `dev` | `concurrently "npm run dev:renderer" "npm run dev:electron"` | Full dev mode (Vite + Electron) |
| `dev:renderer` | `vite --config vite.config.ts` | Vite dev server on port 5173 |
| `dev:electron` | `npm run build:preload && wait-on http://localhost:5173 && cross-env NODE_ENV=development electron .` | Build preload, wait for Vite, launch Electron |
| `start` | `npm run build:preload && electron .` | Production-like run (expects built renderer) |
| `build` | `npm run build:preload && vite build --config vite.config.ts` | Full production build |
| `build:preload` | `esbuild preload/preload.ts --bundle --platform=node --outfile=dist/preload.js --external:electron` | Bundle preload script |

## Startup Flow

```
index.js
  require('tsx/cjs')            -- enables runtime TypeScript execution
  require('./main/main.ts')     -- loads the main process

main/main.ts  (app.whenReady)
  1. await loadWidgets()        -- scan widgets/ folder, require config+task+extractor for each
  2. registerIpcHandlers()      -- set up all ipcMain.handle() channels
  3. createMainWindow()         -- BrowserWindow loading React dashboard (Vite dev or dist/renderer)

```

## Key Design Decisions

* **No precompilation for main process**: `index.js` uses `tsx/cjs` to run TypeScript at runtime. Only the preload script is bundled via esbuild.
* **Widget plugin system**: Widgets are self-contained folders under `widgets/` with `config.ts`, `task.ts`, `extractor.ts`. The engine discovers and loads them dynamically.
* **Hybrid Data Access**:
* *Reads*: The app opens real browser windows and injects JavaScript to extract table/DOM data.
* *Writes/Actions*: `apiService.ts` extracts `localStorage.getItem('embedToken')` from the Dice session and makes direct HTTP `fetch` calls to `https://heimdall.eka.io` for workflow mutations.


* **Context isolation**: `contextIsolation: true`, `nodeIntegration: false`. The renderer communicates with main only through `window.electronAPI` exposed via `contextBridge`.
* **Background ID Resolution**: The app relies heavily on string references (`invoiceRef`). When an internal database `_id` is required for the Heimdall API, it silently navigates a hidden window to resolve the URL ID via URL parsing.

## What the App Does NOT Have

* No tests (no test runner configured)
* No database or persistent storage (data lives in React state, lost on close)
* No extensive environment configuration (relies mostly on hardcoded URLs or `NODE_ENV` for dev/prod detection, though it does peek at `process.env.HEIMDALL_BASE_URL`)
* No electron-builder or packaging config

## Target Platform

Scrapes `https://corporate.dice.tech` -- the Dice corporate platform. Pages involved:

* `/app/invoices` -- main invoices list
* `/app/invoices/pending` -- pending invoices list
* `/app/invoices?_id=<id>` -- individual invoice detail view
* `/app/invoices/pending?_id=<id>` -- individual pending invoice detail view

## Known Issues

1. **`windowManager.ts` line 65 vs did-navigate handler**: In the `did-navigate` handler for the login window, the condition `main && !main.isDestroyed()` is correct, but verify both `did-navigate` and `did-navigate-in-page` handlers are consistent -- they should both check `!main.isDestroyed()` (currently they do).
2. **Unused IPC events**: The renderer subscribes to `widget:taskComplete` and `widget:error` events in `useWidgetAPI.ts`, but the main process never sends these events. Task results are returned directly via the `invoke`/`handle` pattern instead. The subscriptions are dead code.
3. **Unused components**: `WidgetCard.tsx` and `WidgetContainer.tsx` exist but are not imported anywhere in the app.
4. **Unused module**: `extraction/domExtractor.ts` provides generic DOM extraction helpers but is not used by any widget. Widgets define their own extractor scripts.