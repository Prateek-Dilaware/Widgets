import { useState, useEffect } from 'react';
import type { Invoice } from '../types/widget';

interface DeclineModalProps {
  invoice: Invoice;
  onClose: () => void;
  onSuccess: () => void;
}

export function DeclineModal({ invoice, onClose, onSuccess }: DeclineModalProps) {
  const [remark, setRemark] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resolvedId, setResolvedId] = useState<string | null>(invoice.viewId);

  // #region agent log
  useEffect(() => {
    const inv = invoice as unknown as Record<string, unknown>;
    fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},body:JSON.stringify({sessionId:'326509',location:'DeclineModal.tsx',message:'modal invoice',data:{keys:Object.keys(inv),viewId:inv.viewId,id:inv.id,_id:inv._id},timestamp:Date.now(),runId:'run1',hypothesisId:'H2'})}).catch(()=>{});
  }, [invoice]);
  // #endregion

  async function handleSubmit() {
    if (!remark.trim()) {
      setError('Please enter a remark.');
      return;
    }
    let invoiceId = resolvedId;
    if (!invoiceId) {
      try {
        invoiceId = await window.electronAPI.resolveInvoiceIdByRef(invoice.invoiceRef);
        setResolvedId(invoiceId);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    try {
      await window.electronAPI.declineInvoice(invoiceId, remark.trim());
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
            <h2 className="text-xl font-bold text-gray-900">Decline Invoice</h2>
            <p className="mt-0.5 text-sm text-amber-600">Enter a reason to decline invoice</p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
          >
            ✕
          </button>
        </div>

        <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-indigo-500">
          Remark
        </div>
        <textarea
          value={remark}
          onChange={(e) => setRemark(e.target.value)}
          placeholder="Enter Remark"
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
          disabled={submitting}
          className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? (
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              Declining...
            </span>
          ) : (
            'Decline'
          )}
        </button>
      </div>
    </div>
  );
}
