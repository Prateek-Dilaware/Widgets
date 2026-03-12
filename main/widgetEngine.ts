import fs from 'fs';
import path from 'path';
import { BrowserWindow } from 'electron';
import { createWidgetWindow, getWidgetWindow, createScrapingWindow, getMainWindowRef } from './windowManager';
import { executeScript } from '../automation/scriptRunner';
import { createLogger } from '../utils/logger';

const log = createLogger('WidgetEngine');

export interface WidgetConfig {
  id: string;
  name: string;
  description: string;
  version: string;
}

export interface WidgetContext {
  openWindow: (url: string) => Promise<BrowserWindow>;
  executeScript: (win: BrowserWindow, script: string) => Promise<unknown>;
  closeWindow: (win: BrowserWindow) => void;
}

export interface WidgetModule {
  config: WidgetConfig;
  task: {
    execute: (context: WidgetContext, params?: Record<string, unknown>) => Promise<unknown>;
  };
  extractor: {
    script: string;
  };
}

interface RunPayload {
  widgetId: string;
  action?: string;
  params?: Record<string, unknown>;
}

interface OpenPagePayload {
  widgetId: string;
  url: string;
  autoClickInvoiceRef?: string;
}

interface FetchDataPayload {
  widgetId: string;
  query?: Record<string, unknown>;
}

const widgetRegistry = new Map<string, WidgetModule>();

function createWidgetContext(): WidgetContext {
  return {
    openWindow: (url: string) => createScrapingWindow(url),
    executeScript: (win: BrowserWindow, script: string) => executeScript(win, script),
    closeWindow: (win: BrowserWindow) => {
      if (!win.isDestroyed()) win.close();
    },
  };
}

export async function loadWidgets(): Promise<void> {
  const widgetsDir = path.join(__dirname, '..', 'widgets');

  if (!fs.existsSync(widgetsDir)) {
    log.warn('Widgets directory not found');
    return;
  }

  const entries = fs.readdirSync(widgetsDir, { withFileTypes: true });

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;

    const widgetPath = path.join(widgetsDir, entry.name);
    const configPath = path.join(widgetPath, 'config.ts');

    if (!fs.existsSync(configPath)) {
      log.warn(`Skipping ${entry.name}: no config.ts found`);
      continue;
    }

    try {
      const config = require(configPath).default ?? require(configPath);
      const task = require(path.join(widgetPath, 'task.ts'));
      const extractor = require(path.join(widgetPath, 'extractor.ts'));

      widgetRegistry.set(config.id, { config, task, extractor });
      log.info(`Loaded widget: ${config.name} (${config.id})`);
    } catch (err) {
      log.error(`Failed to load widget "${entry.name}":`, err);
    }
  }

  log.info(`Total widgets loaded: ${widgetRegistry.size}`);
}

export function listWidgets(): WidgetConfig[] {
  return Array.from(widgetRegistry.values()).map((w) => w.config);
}

export async function run(payload: RunPayload): Promise<unknown> {
  const widget = widgetRegistry.get(payload.widgetId);
  if (!widget) {
    throw new Error(`Widget not found: ${payload.widgetId}`);
  }

  log.info(`Running widget task: ${payload.widgetId}`);
  const context = createWidgetContext();
  return widget.task.execute(context, payload.params);
}

export async function openPage(payload: OpenPagePayload): Promise<{ success: boolean }> {
  const { widgetId, url, autoClickInvoiceRef } = payload;

  const mainWin = getMainWindowRef();
  const win = createWidgetWindow(widgetId, url);

  if (autoClickInvoiceRef) {
    const safeRef = autoClickInvoiceRef.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    const autoClickScript = `
(function() {
  var targetRef = '${safeRef}';
  var pollMs = 500;
  var maxPollAttempts = 30;

  function findRowAndClick() {
    var rows = Array.from(document.querySelectorAll('table tbody tr'));
    for (var i = 0; i < rows.length; i++) {
      var cells = Array.from(rows[i].querySelectorAll('td'));
      if (cells.length > 0 && cells[0].textContent.trim().indexOf(targetRef) === 0) {
        var actionsCell = cells[cells.length - 1];
        var viewBtn = actionsCell.querySelector('button, a');
        if (viewBtn) viewBtn.click();
        return true;
      }
    }
    return false;
  }

  function getFirstRowText() {
    var row = document.querySelector('table tbody tr');
    if (!row) return null;
    var cell = row.querySelector('td');
    return cell ? cell.textContent.trim() : null;
  }

  function getNextPageButton() {
    var btns = Array.from(document.querySelectorAll('button'));
    var numbered = btns.filter(function(b) { return /^\\d+$/.test(b.textContent.trim()); });
    if (numbered.length === 0) return null;
    var currentPage = 1;
    numbered.forEach(function(b) {
      var isActive = b.getAttribute('aria-current') === 'page'
        || b.classList.contains('Mui-selected')
        || b.classList.contains('active')
        || b.getAttribute('disabled') !== null
        || window.getComputedStyle(b).fontWeight >= '600';
      if (isActive) currentPage = parseInt(b.textContent.trim(), 10);
    });
    var nextBtn = numbered.find(function(b) {
      return parseInt(b.textContent.trim(), 10) === currentPage + 1;
    });
    return nextBtn || null;
  }

  function waitForTableThenSearch() {
    var attempts = 0;
    var interval = setInterval(function() {
      attempts++;
      var rows = document.querySelectorAll('table tbody tr');
      if (rows.length === 0) {
        if (attempts >= maxPollAttempts) clearInterval(interval);
        return;
      }
      clearInterval(interval);
      if (findRowAndClick()) return;
      tryNextPage();
    }, pollMs);
  }

  function tryNextPage() {
    var nextBtn = getNextPageButton();
    if (!nextBtn) return;
    var prevText = getFirstRowText();
    nextBtn.click();
    var attempts = 0;
    var interval = setInterval(function() {
      attempts++;
      var curText = getFirstRowText();
      if (curText && curText !== prevText) {
        clearInterval(interval);
        if (findRowAndClick()) return;
        tryNextPage();
      }
      if (attempts >= maxPollAttempts) clearInterval(interval);
    }, pollMs);
  }

  waitForTableThenSearch();
})();`;

    win.webContents.on('did-finish-load', () => {
      win.webContents.executeJavaScript(autoClickScript).catch(() => {});
    });
  }

  win.on('closed', () => {
    if (mainWin && !mainWin.isDestroyed()) {
      mainWin.webContents.send('widget:windowClosed', { widgetId });
    }
  });

  return { success: true };
}

export async function fetchData(payload: FetchDataPayload): Promise<unknown> {
  const widget = widgetRegistry.get(payload.widgetId);
  if (!widget) {
    throw new Error(`Widget not found: ${payload.widgetId}`);
  }

  const win = getWidgetWindow(payload.widgetId);
  if (!win) {
    throw new Error(`No open window for widget: ${payload.widgetId}`);
  }

  log.info(`Extracting data for widget: ${payload.widgetId}`);
  return executeScript(win, widget.extractor.script);
}
