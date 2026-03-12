import { BrowserWindow } from 'electron';
import fs from 'fs';
import path from 'path';
import { createLogger } from '../utils/logger';

const log = createLogger('ScriptRunner');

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

export async function executeScript(win: BrowserWindow, script: string): Promise<unknown> {
  if (win.isDestroyed()) {
    throw new Error('Target window has been destroyed');
  }

  log.debug('Executing script in window...');
  try {
    // #region agent log
    dbg({ sessionId: 'd79c6f', location: 'automation/scriptRunner.ts:executeScript', message: 'executeJavaScript starting', data: { scriptLength: script ? script.length : 0, url: win.webContents.getURL() }, timestamp: Date.now(), runId: 'pre', hypothesisId: 'H6' });
    // #endregion
    const result = await win.webContents.executeJavaScript(script);
    // #region agent log
    dbg({ sessionId: 'd79c6f', location: 'automation/scriptRunner.ts:executeScript', message: 'executeJavaScript finished', data: { resultType: typeof result, isObject: !!result && typeof result === 'object', keys: result && typeof result === 'object' ? Object.keys(result as any).slice(0, 20) : [] }, timestamp: Date.now(), runId: 'pre', hypothesisId: 'H6' });
    // #endregion
    log.debug('Script executed successfully');
    return result;
  } catch (err) {
    log.error('Script execution failed:', err);
    throw err;
  }
}

export async function navigateTo(win: BrowserWindow, url: string): Promise<void> {
  if (win.isDestroyed()) {
    throw new Error('Target window has been destroyed');
  }

  log.info(`Navigating to: ${url}`);
  await win.loadURL(url);
}

export async function clickElement(win: BrowserWindow, selector: string): Promise<void> {
  const script = `document.querySelector('${selector}')?.click()`;
  await executeScript(win, script);
}

export async function fillInput(win: BrowserWindow, selector: string, value: string): Promise<void> {
  const script = `
    (function() {
      const el = document.querySelector('${selector}');
      if (!el) throw new Error('Element not found: ${selector}');
      el.value = ${JSON.stringify(value)};
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    })();
  `;
  await executeScript(win, script);
}
