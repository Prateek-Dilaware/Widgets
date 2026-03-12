# Widget System

## Plugin Structure

Every widget lives in its own folder under `widgets/` and must contain exactly 3 files:

```
widgets/
  <widget-name>/
    config.ts       -- metadata (id, name, description, version)
    task.ts         -- orchestration logic (what the widget does when run)
    extractor.ts    -- DOM scraping script (JavaScript string injected into page)
```

## How Widgets Are Loaded

`widgetEngine.loadWidgets()` (called once at startup from `main/main.ts`):

1. Scans `__dirname/../widgets/` for subdirectories
2. For each directory, checks if `config.ts` exists
3. Requires `config.ts`, `task.ts`, `extractor.ts` via `require()`
4. Reads `config.default ?? config` to get the config object
5. Registers the widget in `widgetRegistry` Map keyed by `config.id`

The registry stores a `WidgetModule` for each widget.

## Core Interfaces

All defined in `main/widgetEngine.ts`:

```typescript
interface WidgetConfig {
  id: string;          // unique identifier, e.g. 'invoice'
  name: string;        // display name, e.g. 'Invoice Manager'
  description: string; // shown in dashboard UI
  version: string;     // semver string
}

interface WidgetContext {
  openWindow: (url: string) => Promise<BrowserWindow>;     // creates a scraping window
  executeScript: (win: BrowserWindow, script: string) => Promise<unknown>;  // runs JS in page
  closeWindow: (win: BrowserWindow) => void;                // closes the window
}

interface WidgetModule {
  config: WidgetConfig;
  task: {
    execute: (context: WidgetContext, params?: Record<string, unknown>) => Promise<unknown>;
  };
  extractor: {
    script: string;   // JavaScript IIFE string for DOM extraction
  };
}
```

## config.ts Pattern

Every config.ts follows the same shape:

```typescript
import type { WidgetConfig } from '../../main/widgetEngine';

const config: WidgetConfig = {
  id: 'widget-id',
  name: 'Widget Display Name',
  description: 'What this widget does.',
  version: '1.0.0',
};

export default config;
```

## task.ts Pattern

Exports an `execute` function. This is the entry point when a widget is run:

```typescript
import type { WidgetContext } from '../../main/widgetEngine';

export async function execute(
  context: WidgetContext,
  params?: Record<string, unknown>
): Promise<unknown> {
  // 1. Open a browser window to the target URL
  const win = await context.openWindow('https://...');

  try {
    // 2. Wait for page content to be ready
    // 3. Run the extractor script
    const { script } = require('./extractor');
    const data = await context.executeScript(win, script);

    // 4. Post-process data if needed
    // 5. Return results
    return data;
  } finally {
    // 6. Always close the window
    context.closeWindow(win);
  }
}
```

### Common Task Techniques

**Table polling** -- Waits for a table to have rows before extracting:
```typescript
const WAIT_FOR_TABLE_SCRIPT = `
(function() {
  var rows = document.querySelectorAll('table tbody tr');
  return rows.length > 0;
})();
`;

// Poll every 500ms, timeout after 15s
while (Date.now() - startTime < 15000) {
  await new Promise(r => setTimeout(r, 500));
  const ready = await context.executeScript(win, WAIT_FOR_TABLE_SCRIPT);
  if (ready) break;
}
```

**Pagination** (pending-invoice only):
- Reads pagination info via a script that finds numbered buttons
- Detects current page by aria-current, CSS class, or font-weight
- Clicks next page button, waits for first row to change, then extracts

## extractor.ts Pattern

Exports a `script` string -- a JavaScript IIFE that runs in the page context (via `executeJavaScript`):

```typescript
export const script = `
(function() {
  const table = document.querySelector('table');
  if (!table) return { error: 'Table not found' };

  const rows = Array.from(table.querySelectorAll('tbody tr'));
  if (rows.length === 0) return { error: 'No rows found' };

  return rows.map(function(row) {
    const cells = Array.from(row.querySelectorAll('td'));
    // ... map cells to data object
    return { field1: ..., field2: ... };
  }).filter(Boolean);
})();
`;
```

### Extractor Constraints

- Must be a **plain JavaScript string** (no TypeScript, no Node APIs, no Electron APIs)
- Runs inside a web page via `webContents.executeJavaScript()`
- Must return **serializable data** (no DOM nodes, no functions)
- Should return `{ error: string }` on failure for the task to handle
- Uses `var` instead of `const`/`let` in some places for broader compatibility

### viewId Extraction Strategies (5 Fallbacks)

The invoice extractors try these strategies in order to get the `_id` for each row:

1. **Link href**: Look for `<a href="..._id=xxx">` in the actions cell
2. **Data attributes**: Check `data-id` or `data-row-id` on the row element
3. **Button attributes**: Check `data-id` or `data-invoice-id` on the View button; parse `onclick` for numeric IDs
4. **Any link in row**: Search all `<a>` tags in the row for `_id=` in href
5. **React fiber tree**: Walk the React internal fiber tree (`__reactFiber$` / `__reactInternalInstance$`) up to 15 levels, looking for `_id`, `invoiceId`, or nested `data._id`, `row._id`, `invoice._id`, `item._id` in props

If all 5 fail, `viewId` remains `null`. The "View" action in the dashboard no longer relies on `viewId` -- instead it passes `invoiceRef` to `widgetEngine.openPage()` which injects an auto-click script that searches the table for the matching row and clicks its View button (with pagination support). This auto-click logic lives in `widgetEngine.ts`, not in the widget tasks.

## Existing Widgets

### `example` (widgets/example/)

- **Purpose**: Placeholder to verify the plugin system works
- **Uses browser**: No
- **Uses extractor**: No (extractor exists but task doesn't call it)
- **Returns**: `{ message, timestamp, params }`
- **Parameters**: Passes through any params received

### `invoice` (widgets/invoice/)

- **Config ID**: `invoice`
- **Target URL**: `https://corporate.dice.tech/app/invoices`
- **Flow**: Open page -> wait for table -> extract all rows -> close window
- **Returns**: `Invoice[]`
- **Parameters**: None
- **Data shape**:
  ```typescript
  {
    invoiceRef: string;     // from cell 0 (first line of text)
    businessName: string;   // cell 1
    billNumber: string;     // cell 2
    billDate: string;       // cell 3
    amount: string;         // cell 4
    category: string;       // cell 5
    service: string;        // cell 6
    status: string;         // cell 7
    poNumber: string;       // cell 8
    viewId: string | null;  // cell 9 (actions) -- extracted via 5 strategies in extractor
  }
  ```

### `pending-invoice` (widgets/pending-invoice/)

- **Config ID**: `pending-invoice`
- **Target URL**: `https://corporate.dice.tech/app/invoices/pending`
- **Flow**: Open page -> wait for table -> extract current page -> paginate through all pages -> close window
- **Returns**: `Invoice[]`
- **Parameters**:
  - `mode`: `'all'` (default) or `'topN'`
  - `count`: number (only used when mode is `'topN'`)
- **Data shape**: Same as invoice widget
- **Pagination**: Finds numbered buttons in the DOM, clicks next page, detects page change by comparing first row's text content

## How to Create a New Widget

1. Create a new folder under `widgets/`, e.g. `widgets/my-widget/`
2. Create `config.ts`:
   ```typescript
   import type { WidgetConfig } from '../../main/widgetEngine';
   const config: WidgetConfig = {
     id: 'my-widget',
     name: 'My Widget',
     description: 'Does something useful.',
     version: '1.0.0',
   };
   export default config;
   ```
3. Create `extractor.ts` with a `script` export containing a JavaScript IIFE
4. Create `task.ts` with an `execute(context, params?)` export
5. Restart the app -- the widget engine will auto-discover the new folder

No registration or configuration changes are needed. The engine scans `widgets/` at startup.
