export interface WidgetConfig {
  id: string;
  name: string;
  description: string;
  version: string;
}

export interface WidgetResult {
  widgetId: string;
  data: unknown;
  timestamp: number;
}

export type WidgetStatus = 'idle' | 'running' | 'success' | 'error';

export interface WidgetState {
  config: WidgetConfig;
  status: WidgetStatus;
  result: WidgetResult | null;
  error: string | null;
}

export interface Invoice {
  invoiceRef: string;
  businessName: string;
  billNumber: string;
  billDate: string;
  amount: string;
  category: string;
  service: string;
  status: string;
  poNumber: string;
  viewId: string | null;
}

export interface FlowStage {
  id: string;
  name: string;
}

export interface ElectronAPI {
  login: () => Promise<{ success: boolean }>;
  checkAuth: () => Promise<{ authenticated: boolean }>;
  onAuthEvent: (
    channel: 'auth:loginComplete',
    callback: (data: unknown) => void,
  ) => () => void;
  runWidgetTask: (
    widgetId: string,
    action?: string,
    params?: Record<string, unknown>,
  ) => Promise<unknown>;
  openWidgetPage: (widgetId: string, url: string, autoClickInvoiceRef?: string) => Promise<{ success: boolean }>;
  fetchWidgetData: (
    widgetId: string,
    query?: Record<string, unknown>,
  ) => Promise<unknown>;
  listWidgets: () => Promise<WidgetConfig[]>;
  onWidgetEvent: (
    channel: 'widget:taskComplete' | 'widget:error' | 'widget:windowClosed',
    callback: (data: unknown) => void,
  ) => () => void;
  declineInvoice: (invoiceId: string, remark: string) => Promise<unknown>;
  getFlowStages: (invoiceId: string) => Promise<FlowStage[]>;
  revertToWorkflow: (invoiceId: string, stage: string, remarks: string) => Promise<unknown>;
  resolveInvoiceIdByRef: (invoiceRef: string) => Promise<string>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
