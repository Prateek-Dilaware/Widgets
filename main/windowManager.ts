import { BrowserWindow, session } from 'electron';
import fs from 'fs';
import path from 'path';
import { createLogger } from '../utils/logger';

const log = createLogger('WindowManager');

const isDev = process.env.NODE_ENV === 'development';

const DICE_BASE_URL = 'https://corporate.dice.tech';

const managedWindows = new Map<string, BrowserWindow>();
let mainWindowRef: BrowserWindow | null = null;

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

export function getMainWindowRef(): BrowserWindow | null {
  return mainWindowRef;
}

export function createMainWindow(): BrowserWindow {
  const preloadPath = path.join(__dirname, '..', 'dist', 'preload.js');

  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'Dice Widgets',
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (isDev) {
    win.loadURL('http://localhost:5173');
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'renderer', 'index.html'));
  }

  mainWindowRef = win;
  win.on('closed', () => { mainWindowRef = null; });

  log.info('Main window created');
  return win;
}

export function createLoginWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1024,
    height: 768,
    title: 'Login to Dice',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  win.loadURL(DICE_BASE_URL);

  win.webContents.on('did-navigate', (_event, url) => {
    if (url.includes('/app/') || url.includes('/app')) {
      log.info('Login successful — authenticated URL detected');
      const main = getMainWindowRef();
      if (main && !main.isDestroyed()) {
        main.webContents.send('auth:loginComplete', { authenticated: true });
      }
      win.close();
    }
  });

  win.webContents.on('did-navigate-in-page', (_event, url) => {
    if (url.includes('/app/') || url.includes('/app')) {
      log.info('Login successful — authenticated URL detected (in-page)');
      const main = getMainWindowRef();
      if (main && !main.isDestroyed()) {
        main.webContents.send('auth:loginComplete', { authenticated: true });
      }
      win.close();
    }
  });

  log.info('Login window opened');
  return win;
}

export async function checkAuth(): Promise<boolean> {
  try {
    const cookies = await session.defaultSession.cookies.get({ url: DICE_BASE_URL });
    const hasSession = cookies.some(
      (c) => c.name.toLowerCase().includes('token') ||
             c.name.toLowerCase().includes('session') ||
             c.name.toLowerCase().includes('auth'),
    );
    // #region agent log
    fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},body:JSON.stringify({sessionId:'326509',location:'main/windowManager.ts:checkAuth',message:'checkAuth result',data:{hasSession,cookieCount:cookies.length,cookieNames:cookies.map((c:any)=>c.name).join(',')},timestamp:Date.now(),runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    log.info(`Auth check: ${hasSession ? 'authenticated' : 'not authenticated'} (${cookies.length} cookies)`);
    return hasSession;
  } catch (err: any) {
    // #region agent log
    fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},body:JSON.stringify({sessionId:'326509',location:'main/windowManager.ts:checkAuth:error',message:'checkAuth error',data:{error:String(err)},timestamp:Date.now(),runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    log.error('Auth check failed:', err);
    return false;
  }
}

export function createScrapingWindow(url: string): Promise<BrowserWindow> {
  return new Promise((resolve, reject) => {
    // #region agent log
    dbg({ sessionId: 'd79c6f', location: 'main/windowManager.ts:createScrapingWindow', message: 'createScrapingWindow called', data: { url }, timestamp: Date.now(), runId: 'pre', hypothesisId: 'H5' });
    // #endregion
    const win = new BrowserWindow({
      width: 1280,
      height: 900,
      show: true,
      title: 'Dice - Loading...',
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });

    win.webContents.on('did-finish-load', () => {
      log.info(`Scraping window loaded: ${url}`);
      resolve(win);
    });

    win.webContents.on('did-fail-load', (_event, errorCode, errorDescription) => {
      log.error(`Scraping window failed to load: ${errorDescription} (${errorCode})`);
      if (!win.isDestroyed()) win.close();
      reject(new Error(`Page load failed: ${errorDescription}`));
    });

    win.loadURL(url);
  });
}

export function createWidgetWindow(widgetId: string, url: string): BrowserWindow {
  const win = new BrowserWindow({
    width: 1024,
    height: 768,
    title: `Widget: ${widgetId}`,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  win.loadURL(url);
  managedWindows.set(widgetId, win);

  win.on('closed', () => {
    managedWindows.delete(widgetId);
    log.info(`Widget window closed: ${widgetId}`);
  });

  log.info(`Widget window created for ${widgetId}: ${url}`);
  return win;
}

export function getWidgetWindow(widgetId: string): BrowserWindow | undefined {
  return managedWindows.get(widgetId);
}

export function closeWidgetWindow(widgetId: string): void {
  const win = managedWindows.get(widgetId);
  if (win && !win.isDestroyed()) {
    win.close();
  }
}

export function getAllWidgetWindows(): Map<string, BrowserWindow> {
  return managedWindows;
}
