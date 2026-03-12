import { app, BrowserWindow } from 'electron';
import { createMainWindow } from './windowManager';
import { registerIpcHandlers } from './ipcRouter';
import { loadWidgets } from './widgetEngine';
import { createLogger } from '../utils/logger';

const log = createLogger('Main');

let mainWindow: BrowserWindow | null = null;

app.whenReady().then(async () => {
  log.info('App ready — initializing...');

  await loadWidgets();
  // #region agent log
  fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},body:JSON.stringify({sessionId:'326509',location:'main/main.ts:15',message:'before registerIpcHandlers',data:{},timestamp:Date.now(),runId:'run1',hypothesisId:'A'})}).catch(()=>{});
  // #endregion
  try {
    registerIpcHandlers();
    // #region agent log
    fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},body:JSON.stringify({sessionId:'326509',location:'main/main.ts:18',message:'registerIpcHandlers succeeded',data:{},timestamp:Date.now(),runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
  } catch (err: any) {
    // #region agent log
    fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},body:JSON.stringify({sessionId:'326509',location:'main/main.ts:21',message:'registerIpcHandlers FAILED',data:{error:String(err),stack:err?.stack?.slice(0,500)},timestamp:Date.now(),runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
  }

  mainWindow = createMainWindow();

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    mainWindow = createMainWindow();
  }
});
