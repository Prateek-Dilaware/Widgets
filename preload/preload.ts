import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  // --- Auth ---
  login: () => ipcRenderer.invoke('auth:login'),

  checkAuth: () => ipcRenderer.invoke('auth:check') as Promise<{ authenticated: boolean }>,

  onAuthEvent: (
    channel: 'auth:loginComplete',
    callback: (data: unknown) => void,
  ) => {
    const listener = (_event: Electron.IpcRendererEvent, data: unknown) => callback(data);
    ipcRenderer.on(channel, listener);
    return () => {
      ipcRenderer.removeListener(channel, listener);
    };
  },

  // --- Widgets ---
  runWidgetTask: (widgetId: string, action?: string, params?: Record<string, unknown>) =>
    ipcRenderer.invoke('widget:run', { widgetId, action, params }),

  openWidgetPage: (widgetId: string, url: string, autoClickInvoiceRef?: string) =>
    ipcRenderer.invoke('widget:openPage', { widgetId, url, autoClickInvoiceRef }),

  fetchWidgetData: (widgetId: string, query?: Record<string, unknown>) =>
    ipcRenderer.invoke('widget:fetchData', { widgetId, query }),

  listWidgets: () => ipcRenderer.invoke('widget:list'),

  onWidgetEvent: (
    channel: 'widget:taskComplete' | 'widget:error' | 'widget:windowClosed',
    callback: (data: unknown) => void,
  ) => {
    const listener = (_event: Electron.IpcRendererEvent, data: unknown) => callback(data);
    ipcRenderer.on(channel, listener);
    return () => {
      ipcRenderer.removeListener(channel, listener);
    };
  },

  // --- Invoice actions ---
  declineInvoice: (invoiceId: string, remark: string) =>
    ipcRenderer.invoke('invoice:decline', { invoiceId, remark }),

  getFlowStages: (invoiceId: string) =>
    ipcRenderer.invoke('invoice:getFlowStages', { invoiceId }),

  revertToWorkflow: (invoiceId: string, stage: string, remarks: string) =>
    ipcRenderer.invoke('invoice:revertToWorkflow', { invoiceId, stage, remarks }),

  resolveInvoiceIdByRef: (invoiceRef: string) =>
    ipcRenderer.invoke('invoice:resolveIdByRef', { invoiceRef }),
});
