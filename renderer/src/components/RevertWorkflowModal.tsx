import { useState, useEffect } from 'react';
import type { Invoice, FlowStage } from '../types/widget';

interface RevertWorkflowModalProps {
  invoice: Invoice;
  onClose: () => void;
  onSuccess: () => void;
}

export function RevertWorkflowModal({ invoice, onClose, onSuccess }: RevertWorkflowModalProps) {
  const [stages, setStages] = useState<FlowStage[]>([]);
  const [loadingStages, setLoadingStages] = useState(true);
  const [stageError, setStageError] = useState<string | null>(null);

  const [selectedStage, setSelectedStage] = useState('');
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resolvedId, setResolvedId] = useState<string | null>(invoice.viewId);

  // #region agent log
  useEffect(() => {
    const inv = invoice as unknown as Record<string, unknown>;
    fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},body:JSON.stringify({sessionId:'326509',location:'RevertWorkflowModal.tsx',message:'modal invoice',data:{keys:Object.keys(inv),viewId:inv.viewId,id:inv.id,_id:inv._id},timestamp:Date.now(),runId:'run1',hypothesisId:'H2'})}).catch(()=>{});
  }, [invoice]);
  // #endregion

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        let invoiceId = resolvedId;
        if (!invoiceId) {
          invoiceId = await window.electronAPI.resolveInvoiceIdByRef(invoice.invoiceRef);
          if (!cancelled) setResolvedId(invoiceId);
        }
        const result = await window.electronAPI.getFlowStages(invoiceId);
        if (!cancelled) {
          setStages(result);
          if (result.length > 0) setSelectedStage(result[0].id);
        }
      } catch (err) {
        if (!cancelled) setStageError(err instanceof Error ? err.message : String(err));
      } finally {
        if (!cancelled) setLoadingStages(false);
      }
    })();
    return () => { cancelled = true; };

  }, [invoice, resolvedId]);

  async function handleSubmit() {
    if (!selectedStage) {
      setError('Please select an approver stage.');
      return;
    }
    let invoiceId = resolvedId;
    if (!invoiceId) {
      setError('Invoice ID not available.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await window.electronAPI.revertToWorkflow(
        invoiceId,
        selectedStage,
        remarks.trim() || 'No remarks',
      );
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Revert Invoice</h2>
            <p className="mt-0.5 text-sm text-amber-600">Select the stage you want to revert</p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
          >
            ✕
          </button>
        </div>

        <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-indigo-500">
          Select Approver
        </div>
        {loadingStages ? (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-500">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
            Loading stages...
          </div>
        ) : stageError ? (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {stageError}
          </div>
        ) : (
          <select
            value={selectedStage}
            onChange={(e) => setSelectedStage(e.target.value)}
            className="mb-4 w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          >
            <option value="" disabled>Select Approver</option>
            {stages.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        )}

        <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-indigo-500">
          Remarks
        </div>
        <textarea
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="Enter Remarks"
          rows={3}
          className="mb-4 w-full rounded-lg border border-gray-300 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
        />

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <button
          onClick={handleSubmit}
          disabled={submitting || loadingStages || !!stageError}
          className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? (
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              Reverting...
            </span>
          ) : (
            'Revert'
          )}
        </button>
      </div>
    </div>
  );
}
