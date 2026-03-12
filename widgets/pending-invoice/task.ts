import type { WidgetContext } from '../../main/widgetEngine';
import type { BrowserWindow } from 'electron';
import fs from 'fs';
import path from 'path';

const PENDING_INVOICES_URL = 'https://corporate.dice.tech/app/invoices/pending';
const INVOICE_DETAIL_URL_BASE = 'https://corporate.dice.tech/app/invoices/pending?_id=';
const WAIT_TIMEOUT_MS = 15000;
const POLL_INTERVAL_MS = 500;
const PAGE_LOAD_TIMEOUT_MS = 10000;

const WAIT_FOR_TABLE_SCRIPT = `
(function() {
  var rows = document.querySelectorAll('table tbody tr');
  return rows.length > 0;
})();
`;

const GET_FIRST_ROW_ID_SCRIPT = `
(function() {
  var row = document.querySelector('table tbody tr');
  if (!row) return null;
  var cell = row.querySelector('td');
  return cell ? cell.textContent.trim() : null;
})();
`;

const GET_PAGINATION_INFO_SCRIPT = `
(function() {
  var paginationBtns = Array.from(document.querySelectorAll('button'));
  var numbered = paginationBtns.filter(function(btn) {
    return /^\\d+$/.test(btn.textContent.trim());
  });
  if (numbered.length === 0) return { currentPage: 1, totalPages: 1, hasNext: false };

  var currentPage = 1;
  numbered.forEach(function(btn) {
    var isActive = btn.getAttribute('aria-current') === 'page'
      || btn.classList.contains('Mui-selected')
      || btn.classList.contains('active')
      || btn.getAttribute('disabled') !== null
      || window.getComputedStyle(btn).fontWeight >= '600';
    if (isActive) currentPage = parseInt(btn.textContent.trim(), 10);
  });

  var maxPage = Math.max.apply(null, numbered.map(function(btn) {
    return parseInt(btn.textContent.trim(), 10);
  }));

  return {
    currentPage: currentPage,
    totalPages: maxPage,
    hasNext: currentPage < maxPage
  };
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

function makeClickNextPageScript(nextPageNum: number): string {
  return `
(function() {
  var paginationBtns = Array.from(document.querySelectorAll('button'));
  var target = paginationBtns.find(function(btn) {
    return btn.textContent.trim() === '${nextPageNum}';
  });
  if (target) { target.click(); return true; }
  return false;
})();
`;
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

  try {
    const debugInfo = (await context.executeScript(
      win,
      `
(function() {
  var table = document.querySelector('table');
  var rows = table ? table.querySelectorAll('tbody tr') : [];
  return {
    hasTable: !!table,
    rowCount: rows.length,
    href: location.href
  };
})();
`,
    )) as { hasTable: boolean; rowCount: number; href: string } | null;

    // #region agent log
    fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{
      method:'POST',
      headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},
      body:JSON.stringify({
        sessionId:'326509',
        location:'pending-invoice/task.ts:waitForTable:timeout',
        message:'waitForTable timeout',
        data:{
          elapsed: Date.now() - startTime,
          debugInfo: debugInfo || null,
        },
        timestamp:Date.now(),
        runId:'run-table-timeout',
        hypothesisId:'T1'
      })
    }).catch(()=>{});
    // #endregion
  } catch {
    // ignore debug errors
  }

  throw new Error('Pending invoice table did not load within timeout');
}

async function waitForPageChange(
  context: WidgetContext,
  win: BrowserWindow,
  previousFirstRowId: string | null,
): Promise<void> {
  const startTime = Date.now();

  while (Date.now() - startTime < PAGE_LOAD_TIMEOUT_MS) {
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    try {
      const currentFirstRowId = (await context.executeScript(win, GET_FIRST_ROW_ID_SCRIPT)) as string | null;
      if (currentFirstRowId && currentFirstRowId !== previousFirstRowId) return;
    } catch {
      // Table might be refreshing
    }
  }

  throw new Error('Page did not change after clicking next');
}

async function extractCurrentPage(context: WidgetContext, win: BrowserWindow): Promise<Record<string, unknown>[]> {
  const { script } = require('./extractor');
  const result = await context.executeScript(win, script);

  if (result && typeof result === 'object' && 'error' in (result as Record<string, unknown>)) {
    throw new Error((result as { error: string }).error);
  }

  return Array.isArray(result) ? (result as Record<string, unknown>[]) : [];
}

function buildInvoiceDetailUrl(viewId: string): string {
  const trimmed = String(viewId).trim();
  if (!trimmed) throw new Error('Missing viewId');
  return `${INVOICE_DETAIL_URL_BASE}${encodeURIComponent(trimmed)}`;
}

export async function execute(
  context: WidgetContext,
  params?: Record<string, unknown>,
): Promise<unknown> {
  const viewId = typeof params?.viewId === 'string' ? params.viewId : null;
  const detailMode = !!viewId;

  // #region agent log
  dbg({ sessionId: 'd79c6f', location: 'widgets/pending-invoice/task.ts:execute', message: 'pending-invoice task started', data: { detailMode, viewId: viewId || null, mode: (params as any)?.mode ?? null }, timestamp: Date.now(), runId: 'pre', hypothesisId: 'H4' });
  // #endregion

  if (detailMode) {
    const win = await context.openWindow(buildInvoiceDetailUrl(viewId as string));
    try {
      const { script } = require('../invoice/detailExtractor');
      const details = await context.executeScript(win, script);

      if (details && typeof details === 'object' && 'error' in (details as Record<string, unknown>)) {
        throw new Error((details as { error: string }).error);
      }

      return details;
    } finally {
      context.closeWindow(win);
    }
  }

  const mode = (params?.mode as string) || 'all';
  const count = typeof params?.count === 'number' ? params.count : 0;

  const win = await context.openWindow(PENDING_INVOICES_URL);

  try {
    await waitForTable(context, win);

    const allInvoices: Record<string, unknown>[] = [];

    const firstPageRows = await extractCurrentPage(context, win);
    allInvoices.push(...firstPageRows);

    if (mode === 'topN' && count > 0 && allInvoices.length >= count) {
      return allInvoices.slice(0, count);
    }

    const paginationInfo = (await context.executeScript(win, GET_PAGINATION_INFO_SCRIPT)) as {
      currentPage: number;
      totalPages: number;
      hasNext: boolean;
    };

    let currentPage = paginationInfo.currentPage;

    while (currentPage < paginationInfo.totalPages) {
      if (mode === 'topN' && count > 0 && allInvoices.length >= count) break;

      const previousFirstRowId = (await context.executeScript(win, GET_FIRST_ROW_ID_SCRIPT)) as string | null;
      const nextPage = currentPage + 1;
      const clicked = (await context.executeScript(win, makeClickNextPageScript(nextPage))) as boolean;

      if (!clicked) break;

      await waitForPageChange(context, win, previousFirstRowId);
      await waitForTable(context, win);

      const pageRows = await extractCurrentPage(context, win);
      allInvoices.push(...pageRows);
      currentPage = nextPage;
    }

    if (mode === 'topN' && count > 0) {
      return allInvoices.slice(0, count);
    }

    return allInvoices;
  } finally {
    context.closeWindow(win);
  }
}
