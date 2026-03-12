import { useState, useEffect, useCallback } from 'react';
import type { WidgetConfig, WidgetState, WidgetStatus } from '../types/widget';

export function useWidgetAPI() {
  const [widgets, setWidgets] = useState<WidgetState[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function fetchWidgets() {
      try {
        const configs: WidgetConfig[] = await window.electronAPI.listWidgets();
        if (cancelled) return;

        setWidgets(
          configs.map((config) => ({
            config,
            status: 'idle' as WidgetStatus,
            result: null,
            error: null,
          })),
        );
      } catch (err) {
        console.error('Failed to list widgets:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchWidgets();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!window.electronAPI) {
      console.warn('electronAPI not available — preload may have failed to load');
      return;
    }

    const unsubComplete = window.electronAPI.onWidgetEvent(
      'widget:taskComplete',
      (data) => {
        const { widgetId, result } = data as { widgetId: string; result: unknown };
        setWidgets((prev) =>
          prev.map((w) =>
            w.config.id === widgetId
              ? { ...w, status: 'success', result: { widgetId, data: result, timestamp: Date.now() }, error: null }
              : w,
          ),
        );
      },
    );

    const unsubError = window.electronAPI.onWidgetEvent(
      'widget:error',
      (data) => {
        const { widgetId, error } = data as { widgetId: string; error: string };
        setWidgets((prev) =>
          prev.map((w) =>
            w.config.id === widgetId
              ? { ...w, status: 'error', error }
              : w,
          ),
        );
      },
    );

    return () => {
      unsubComplete();
      unsubError();
    };
  }, []);

  const runWidget = useCallback(async (widgetId: string, action?: string, params?: Record<string, unknown>) => {
    setWidgets((prev) =>
      prev.map((w) =>
        w.config.id === widgetId ? { ...w, status: 'running', error: null } : w,
      ),
    );

    try {
      // #region agent log
      fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'d79c6f'},body:JSON.stringify({sessionId:'d79c6f',location:'renderer/src/hooks/useWidgetAPI.ts:runWidget',message:'Calling electronAPI.runWidgetTask',data:{widgetId,hasAction:typeof action==='string'&&action.length>0,paramsKeys:params?Object.keys(params):[],viewId:typeof (params as any)?.viewId==='string'?(params as any).viewId:null},timestamp:Date.now(),runId:'pre',hypothesisId:'H2'})}).catch(()=>{});
      // #endregion
      const result = await window.electronAPI.runWidgetTask(widgetId, action, params);
      // #region agent log
      fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'d79c6f'},body:JSON.stringify({sessionId:'d79c6f',location:'renderer/src/hooks/useWidgetAPI.ts:runWidget',message:'electronAPI.runWidgetTask resolved',data:{widgetId,type:typeof result,isArray:Array.isArray(result),isObject:!!result&&typeof result==='object'},timestamp:Date.now(),runId:'pre',hypothesisId:'H7'})}).catch(()=>{});
      // #endregion
      setWidgets((prev) =>
        prev.map((w) =>
          w.config.id === widgetId
            ? { ...w, status: 'success', result: { widgetId, data: result, timestamp: Date.now() }, error: null }
            : w,
        ),
      );
      return result;
    } catch (err) {
      // #region agent log
      fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'d79c6f'},body:JSON.stringify({sessionId:'d79c6f',location:'renderer/src/hooks/useWidgetAPI.ts:runWidget:catch',message:'electronAPI.runWidgetTask threw',data:{widgetId,error:err instanceof Error?err.message:String(err)},timestamp:Date.now(),runId:'pre',hypothesisId:'H2'})}).catch(()=>{});
      // #endregion
      const errorMsg = err instanceof Error ? err.message : String(err);
      setWidgets((prev) =>
        prev.map((w) =>
          w.config.id === widgetId ? { ...w, status: 'error', error: errorMsg } : w,
        ),
      );
      throw err;
    }
  }, []);

  const openWidgetPage = useCallback(async (widgetId: string, url: string, autoClickInvoiceRef?: string) => {
    return window.electronAPI.openWidgetPage(widgetId, url, autoClickInvoiceRef);
  }, []);

  return { widgets, loading, runWidget, openWidgetPage };
}
