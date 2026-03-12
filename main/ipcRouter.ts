import { ipcMain } from 'electron';
import fs from 'fs';
import path from 'path';
import * as widgetEngine from './widgetEngine';
import * as apiService from './apiService';
import { createLoginWindow, checkAuth } from './windowManager';
import { createLogger } from '../utils/logger';

const log = createLogger('IpcRouter');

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

export function registerIpcHandlers(): void {
  // --- Auth handlers ---
  ipcMain.handle('auth:login', async () => {
    try {
      createLoginWindow();
      return { success: true };
    } catch (err) {
      log.error('auth:login failed:', err);
      throw err;
    }
  });

  ipcMain.handle('auth:check', async () => {
    try {
      return { authenticated: await checkAuth() };
    } catch (err) {
      log.error('auth:check failed:', err);
      throw err;
    }
  });

  // --- Widget handlers ---
  ipcMain.handle('widget:run', async (_event, payload) => {
    try {
      // #region agent log
      dbg({ sessionId: 'd79c6f', location: 'main/ipcRouter.ts:widget:run', message: 'widget:run received', data: { widgetId: payload?.widgetId, hasAction: !!payload?.action, paramsKeys: payload?.params ? Object.keys(payload.params) : [], viewId: payload?.params?.viewId ?? null }, timestamp: Date.now(), runId: 'pre', hypothesisId: 'H3' });
      // #endregion
      return await widgetEngine.run(payload);
    } catch (err) {
      log.error('widget:run failed:', err);
      throw err;
    }
  });

  ipcMain.handle('widget:openPage', async (_event, payload) => {
    try {
      return await widgetEngine.openPage(payload);
    } catch (err) {
      log.error('widget:openPage failed:', err);
      throw err;
    }
  });

  ipcMain.handle('widget:fetchData', async (_event, payload) => {
    try {
      return await widgetEngine.fetchData(payload);
    } catch (err) {
      log.error('widget:fetchData failed:', err);
      throw err;
    }
  });

  ipcMain.handle('widget:list', async () => {
    try {
      return widgetEngine.listWidgets();
    } catch (err) {
      log.error('widget:list failed:', err);
      throw err;
    }
  });

  // --- Invoice action handlers ---
  ipcMain.handle('invoice:decline', async (_event, payload) => {
    try {
      const { invoiceId, remark } = payload as { invoiceId: string; remark: string };
      return await apiService.declineInvoice(invoiceId, remark);
    } catch (err) {
      log.error('invoice:decline failed:', err);
      throw err;
    }
  });

  ipcMain.handle('invoice:getFlowStages', async (_event, payload) => {
    try {
      const { invoiceId } = payload as { invoiceId: string };
      return await apiService.getInvoiceFlowStages(invoiceId);
    } catch (err) {
      log.error('invoice:getFlowStages failed:', err);
      throw err;
    }
  });

  ipcMain.handle('invoice:revertToWorkflow', async (_event, payload) => {
    try {
      const { invoiceId, stage, remarks } = payload as {
        invoiceId: string;
        stage: string;
        remarks: string;
      };
      return await apiService.revertToWorkflow(invoiceId, stage, remarks);
    } catch (err) {
      log.error('invoice:revertToWorkflow failed:', err);
      throw err;
    }
  });

  ipcMain.handle('invoice:resolveIdByRef', async (_event, payload) => {
    try {
      const { invoiceRef } = payload as { invoiceRef: string };
      return await apiService.resolveInvoiceIdByRef(invoiceRef);
    } catch (err) {
      log.error('invoice:resolveIdByRef failed:', err);
      throw err;
    }
  });

  log.info('IPC handlers registered');
}
