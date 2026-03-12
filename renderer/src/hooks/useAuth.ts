import { useState, useEffect, useCallback } from 'react';

export function useAuth() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      // #region agent log
      fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},body:JSON.stringify({sessionId:'326509',location:'useAuth.ts:check',message:'auth check start',data:{hasElectronAPI:!!window.electronAPI,apiKeys:window.electronAPI?Object.keys(window.electronAPI):[]},timestamp:Date.now(),runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      try {
        const result = await window.electronAPI.checkAuth();
        // #region agent log
        fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},body:JSON.stringify({sessionId:'326509',location:'useAuth.ts:check:result',message:'auth check result',data:{result},timestamp:Date.now(),runId:'run1',hypothesisId:'C'})}).catch(()=>{});
        // #endregion
        if (!cancelled) setAuthenticated(result.authenticated);
      } catch (err: any) {
        // #region agent log
        fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},body:JSON.stringify({sessionId:'326509',location:'useAuth.ts:check:error',message:'auth check FAILED',data:{error:String(err)},timestamp:Date.now(),runId:'run1',hypothesisId:'C'})}).catch(()=>{});
        // #endregion
        console.error('Auth check failed:', err);
      } finally {
        if (!cancelled) setChecking(false);
      }
    }

    check();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!window.electronAPI) {
      console.warn('electronAPI not available — preload may have failed to load');
      return;
    }
    const unsub = window.electronAPI.onAuthEvent('auth:loginComplete', (data) => {
      const { authenticated: isAuth } = data as { authenticated: boolean };
      setAuthenticated(isAuth);
    });
    return unsub;
  }, []);

  const login = useCallback(async () => {
    if (!window.electronAPI) return;
    await window.electronAPI.login();
  }, []);

  return { authenticated, checking, login };
}
