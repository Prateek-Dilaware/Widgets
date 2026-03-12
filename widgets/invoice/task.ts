import type { WidgetContext } from '../../main/widgetEngine';
import type { BrowserWindow } from 'electron';
import fs from 'fs';
import path from 'path';

const INVOICES_URL = 'https://corporate.dice.tech/app/invoices';
const INVOICE_DETAIL_URL_BASE = 'https://corporate.dice.tech/app/invoices/pending?_id=';
const WAIT_TIMEOUT_MS = 15000;
const POLL_INTERVAL_MS = 500;

const WAIT_FOR_TABLE_SCRIPT = `
(function() {
  var rows = document.querySelectorAll('table tbody tr');
  return rows.length > 0;
})();
`;

function dbg(data: Record<string, unknown>) {
  try {
    fs.appendFileSync(
      path.resolve(process.cwd(), 'debug-d79c6f.log'),
      `${JSON.stringify(data)}\n`,
      'utf8',
    );
  } catch {
    // ignore debug logging errors
  }
}

async function waitForTable(context: WidgetContext, win: BrowserWindow): Promise<void> {
  const startTime = Date.now();
  let tableReady = false;

  while (Date.now() - startTime < WAIT_TIMEOUT_MS) {
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    try {
      tableReady = (await context.executeScript(win, WAIT_FOR_TABLE_SCRIPT)) as boolean;
      if (tableReady) return;
    } catch {
      // Page might still be loading
    }
  }

  throw new Error('Invoice table did not load within timeout');
}

function buildInvoiceDetailUrl(viewId: string): string {
  const trimmed = String(viewId).trim();
  if (!trimmed) throw new Error('Missing viewId');
  return `${INVOICE_DETAIL_URL_BASE}${encodeURIComponent(trimmed)}`;
}

export async function execute(context: WidgetContext, params?: Record<string, unknown>): Promise<unknown> {
  const viewId = typeof params?.viewId === 'string' ? params.viewId : null;
  const detailMode = !!viewId;

  // #region agent log
  dbg({ sessionId: 'd79c6f', location: 'widgets/invoice/task.ts:execute', message: 'invoice task started', data: { detailMode, viewId: viewId || null }, timestamp: Date.now(), runId: 'pre', hypothesisId: 'H4' });
  // #endregion

  const win = await context.openWindow(detailMode ? buildInvoiceDetailUrl(viewId as string) : INVOICES_URL);

  try {
    if (detailMode) {
      const { script } = require('./detailExtractor');
      const details = await context.executeScript(win, script);

      if (details && typeof details === 'object' && 'error' in (details as Record<string, unknown>)) {
        throw new Error((details as { error: string }).error);
      }

      return details;
    }

    await waitForTable(context, win);

    const { script } = require('./extractor');
    const invoices = await context.executeScript(win, script);

    if (invoices && typeof invoices === 'object' && 'error' in (invoices as Record<string, unknown>)) {
      throw new Error((invoices as { error: string }).error);
    }

    return invoices;
  } finally {
    context.closeWindow(win);
  }
}
