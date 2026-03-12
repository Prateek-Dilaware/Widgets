import { BrowserWindow } from 'electron';
import { createLogger } from '../utils/logger';

const log = createLogger('ApiService');

const HEIMDALL_BASE_URL = process.env.HEIMDALL_BASE_URL || 'https://heimdall.eka.io';
const DICE_BASE_URL = 'https://corporate.dice.tech';

async function getToken(): Promise<string> {
  const windows = BrowserWindow.getAllWindows();
  for (const win of windows) {
    try {
      const url = win.webContents.getURL();
      if (url.includes('corporate.dice.tech') || url.includes('dice.tech')) {
        const token = await win.webContents.executeJavaScript(
          `localStorage.getItem('embedToken')`,
        );
        if (token) return token;
      }
    } catch {
      continue;
    }
  }

  const tmpWin = new BrowserWindow({
    width: 400,
    height: 300,
    show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });

  try {
    await tmpWin.loadURL(DICE_BASE_URL);
    const token = await tmpWin.webContents.executeJavaScript(
      `localStorage.getItem('embedToken')`,
    );
    if (!token) throw new Error('embedToken not found in localStorage');
    return token;
  } finally {
    if (!tmpWin.isDestroyed()) tmpWin.close();
  }
}

async function apiRequest<T>(
  method: 'GET' | 'POST',
  path: string,
  body?: Record<string, unknown>,
): Promise<T> {
  const token = await getToken();
  const url = `${HEIMDALL_BASE_URL}${path}`;

  log.info(`${method} ${url}`);

  const res = await fetch(url, {
    method,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json, text/plain, */*',
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    log.error(`API error ${res.status}: ${text}`);
    throw new Error(`API request failed (${res.status}): ${text || res.statusText}`);
  }

  const contentLength = res.headers.get('content-length');
  if (contentLength === '0') return {} as T;

  return res.json() as Promise<T>;
}

export async function declineInvoice(
  invoiceId: string,
  remark: string,
): Promise<unknown> {
  log.info(`Declining invoice ${invoiceId}`);
  return apiRequest('POST', `/admin/vendor/invoicing/${invoiceId}/decline`, { remark });
}

export interface FlowStage {
  id: string;
  name: string;
}

export async function getInvoiceFlowStages(invoiceId: string): Promise<FlowStage[]> {
  log.info(`Fetching flow stages for invoice ${invoiceId}`);

  const details = await apiRequest<Record<string, unknown>>(
    'GET',
    `/admin/settlements/settlements/invoice/${invoiceId}/detailsV2`,
  );

  const invoice = (details as any)?.invoice ?? details;
  const flowId = invoice?.flowId ?? invoice?.flow_id ?? (details as any)?.flowId;

  if (!flowId) {
    log.error('flowId not found in invoice details:', JSON.stringify(details).slice(0, 500));
    throw new Error('Could not determine workflow flowId from invoice details');
  }

  log.info(`Found flowId: ${flowId}`);
  const flowData = await apiRequest<Record<string, unknown>>(
    'GET',
    `/admin/vendor/flow/${flowId}`,
  );

  const stages = extractStages(flowData);
  log.info(`Found ${stages.length} workflow stages`);
  return stages;
}

function extractStages(flowData: Record<string, unknown>): FlowStage[] {
  const raw = (flowData as any)?.stages
    ?? (flowData as any)?.flow?.stages
    ?? (flowData as any)?.data?.stages
    ?? [];

  if (!Array.isArray(raw)) return [];

  return raw
    .map((s: any) => ({
      id: s.id ?? s._id ?? s.stageId ?? s.uuid ?? '',
      name: s.name ?? s.displayName ?? s.stageName ?? s.label ?? s.title ?? 'Unknown Stage',
    }))
    .filter((s: FlowStage) => s.id);
}

export async function revertToWorkflow(
  invoiceId: string,
  stage: string,
  remarks: string,
): Promise<unknown> {
  log.info(`Reverting invoice ${invoiceId} to stage ${stage}`);
  return apiRequest(
    'POST',
    `/admin/vendor/common/vendor-invoice/${invoiceId}/stage.change`,
    { stage, remarks },
  );
}

export async function resolveInvoiceIdByRef(invoiceRef: string): Promise<string> {
  const targetRef = String(invoiceRef || '').trim();
  if (!targetRef) throw new Error('invoiceRef is required to resolve invoice ID');

  const win = new BrowserWindow({
    width: 900,
    height: 700,
    show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: false },
  });

  const baseUrl = 'https://corporate.dice.tech/app/invoices/pending';

  // #region agent log
  fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{
    method:'POST',
    headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},
    body:JSON.stringify({
      sessionId:'326509',
      location:'main/apiService.ts:resolveInvoiceIdByRef',
      message:'resolve start',
      data:{ invoiceRef: targetRef },
      timestamp:Date.now(),
      runId:'run2',
      hypothesisId:'R1'
    })
  }).catch(()=>{});
  // #endregion

  function parseIdFromUrl(url: string): string | null {
    const m = url.match(/[?&]_id=(\d+)/) || url.match(/[?&]id=(\d+)/) || url.match(/\/(\d{5,})(?:\?|$|\/)/);
    return m ? m[1] : null;
  }

  const waitForId = (timeoutMs: number) => new Promise<string>((resolve, reject) => {
    const started = Date.now();
    let done = false;

    const tryUrl = (url: string) => {
      const id = parseIdFromUrl(url);
      if (id && !done) {
        done = true;
        cleanup();
        // #region agent log
        fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{
          method:'POST',
          headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},
          body:JSON.stringify({
            sessionId:'326509',
            location:'main/apiService.ts:resolveInvoiceIdByRef',
            message:'resolve success',
            data:{ invoiceRef: targetRef, resolvedId: id, url },
            timestamp:Date.now(),
            runId:'run2',
            hypothesisId:'R1'
          })
        }).catch(()=>{});
        // #endregion
        resolve(id);
      }
    };

    const onNav = (_e: unknown, url: string) => tryUrl(url);
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      cleanup();
      // #region agent log
      fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{
        method:'POST',
        headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},
        body:JSON.stringify({
          sessionId:'326509',
          location:'main/apiService.ts:resolveInvoiceIdByRef',
          message:'resolve timeout',
          data:{ invoiceRef: targetRef, elapsedMs: Date.now()-started, currentUrl: win.webContents.getURL() },
          timestamp:Date.now(),
          runId:'run2',
          hypothesisId:'R1'
        })
      }).catch(()=>{});
      // #endregion
      reject(new Error('Could not resolve invoice ID from view page navigation (timeout)'));
    }, timeoutMs);

    const cleanup = () => {
      clearTimeout(timer);
      win.webContents.removeListener('did-navigate', onNav as any);
      win.webContents.removeListener('did-navigate-in-page', onNav as any);
    };

    win.webContents.on('did-navigate', onNav as any);
    win.webContents.on('did-navigate-in-page', onNav as any);

    // Also try current url (in case already on view page)
    tryUrl(win.webContents.getURL());
  });

  try {
    await win.loadURL(baseUrl);

    const safeRef = targetRef.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const clickScript = `
(function() {
  var targetRef = '${safeRef}';
  var pollMs = 400;
  var maxPoll = 40;

  function clickMatchingRow() {
    var rows = Array.from(document.querySelectorAll('table tbody tr'));
    for (var i = 0; i < rows.length; i++) {
      var cells = Array.from(rows[i].querySelectorAll('td'));
      if (cells.length === 0) continue;
      var t = (cells[0].textContent || '').trim();
      if (t.indexOf(targetRef) !== -1) {
        var actionsCell = cells[cells.length - 1];
        var btns = Array.from(actionsCell.querySelectorAll('button, a'));
        var viewBtn = btns.find(function(b){ return ((b.textContent||'').trim() === 'View'); }) || btns[0];
        if (viewBtn) { viewBtn.click(); return true; }
      }
    }
    return false;
  }

  function getFirstRowText() {
    var row = document.querySelector('table tbody tr');
    if (!row) return null;
    var cell = row.querySelector('td');
    return cell ? (cell.textContent||'').trim() : null;
  }

  function getNextPageButton() {
    var btns = Array.from(document.querySelectorAll('button'));
    var numbered = btns.filter(function(b) { return /^\\d+$/.test((b.textContent||'').trim()); });
    if (numbered.length === 0) return null;
    var currentPage = 1;
    numbered.forEach(function(b) {
      var isActive = b.getAttribute('aria-current') === 'page'
        || b.classList.contains('Mui-selected')
        || b.classList.contains('active')
        || b.getAttribute('disabled') !== null
        || (window.getComputedStyle(b).fontWeight || '') >= '600';
      if (isActive) currentPage = parseInt((b.textContent||'').trim(), 10);
    });
    return numbered.find(function(b) { return parseInt((b.textContent||'').trim(), 10) === currentPage + 1; }) || null;
  }

  function tryNextPage(prevText) {
    var nextBtn = getNextPageButton();
    if (!nextBtn) return false;
    nextBtn.click();
    var attempts = 0;
    var interval = setInterval(function() {
      attempts++;
      var curText = getFirstRowText();
      if (curText && curText !== prevText) {
        clearInterval(interval);
      }
      if (attempts >= maxPoll) clearInterval(interval);
    }, pollMs);
    return true;
  }

  var attempts = 0;
  var interval = setInterval(function() {
    attempts++;
    var rows = document.querySelectorAll('table tbody tr');
    if (rows.length > 0) {
      if (clickMatchingRow()) { clearInterval(interval); return; }
      var prev = getFirstRowText();
      if (prev) tryNextPage(prev);
    }
    if (attempts >= maxPoll) clearInterval(interval);
  }, pollMs);

  return true;
})();`;

    await win.webContents.executeJavaScript(clickScript).catch(() => {});
    const resolved = await waitForId(15000);
    return resolved;
  } finally {
    if (!win.isDestroyed()) win.close();
  }
}
