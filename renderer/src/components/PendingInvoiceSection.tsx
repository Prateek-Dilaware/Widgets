import { useState } from 'react';
import { InvoiceTable } from './InvoiceTable';
import { DeclineModal } from './DeclineModal';
import { RevertWorkflowModal } from './RevertWorkflowModal';
import type { Invoice } from '../types/widget';

interface PendingInvoiceSectionProps {
  widgetName: string;
  widgetDescription: string;
  authenticated: boolean;
  runWidget: (widgetId: string, action?: string, params?: Record<string, unknown>) => Promise<unknown>;
  openWidgetPage: (widgetId: string, url: string, autoClickInvoiceRef?: string) => Promise<{ success: boolean }>;
}

const DICE_PENDING_INVOICES_BASE = 'https://corporate.dice.tech/app/invoices/pending';

export function PendingInvoiceSection({
  widgetName,
  widgetDescription,
  authenticated,
  runWidget,
  openWidgetPage,
}: PendingInvoiceSectionProps) {
  const [topNCount, setTopNCount] = useState<number>(5);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [declineTarget, setDeclineTarget] = useState<Invoice | null>(null);
  const [revertTarget, setRevertTarget] = useState<Invoice | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  async function handleFetch(mode: 'all' | 'topN') {
    setFetching(true);
    setFetchError(null);
    try {
      const params: Record<string, unknown> = { mode };
      if (mode === 'topN') {
        params.count = topNCount;
      }
      const result = await runWidget('pending-invoice', undefined, params);
      if (Array.isArray(result)) {
        // #region agent log
        const first = (result as Record<string, unknown>[])[0];
        fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'326509'},body:JSON.stringify({sessionId:'326509',location:'PendingInvoiceSection.tsx:handleFetch',message:'invoices fetched',data:{count:result.length,firstKeys:first?Object.keys(first):[],firstViewId:first?.viewId,firstId:first?.id,first_id:first?._id},timestamp:Date.now(),runId:'run1',hypothesisId:'H1'})}).catch(()=>{});
        // #endregion
        setInvoices(result as Invoice[]);
      } else {
        setFetchError('Unexpected response format from pending invoice widget.');
      }
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : String(err));
    } finally {
      setFetching(false);
    }
  }

  async function fetchInvoiceDetails(invoice: Invoice): Promise<Partial<Invoice>> {
    if (!invoice.viewId) return {};
    // #region agent log
    fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'d79c6f'},body:JSON.stringify({sessionId:'d79c6f',location:'renderer/src/components/PendingInvoiceSection.tsx:fetchInvoiceDetails',message:'Calling runWidget(pending-invoice) for details',data:{viewId:invoice.viewId},timestamp:Date.now(),runId:'pre',hypothesisId:'H2'})}).catch(()=>{});
    // #endregion
    const result = await runWidget('pending-invoice', undefined, { viewId: invoice.viewId });
    // #region agent log
    fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'d79c6f'},body:JSON.stringify({sessionId:'d79c6f',location:'renderer/src/components/PendingInvoiceSection.tsx:fetchInvoiceDetails',message:'runWidget(pending-invoice) details returned',data:{type:typeof result,isObject:!!result&&typeof result==='object',keys:result&&typeof result==='object'?Object.keys(result as any).slice(0,20):[]},timestamp:Date.now(),runId:'pre',hypothesisId:'H7'})}).catch(()=>{});
    // #endregion
    return (result && typeof result === 'object') ? (result as Partial<Invoice>) : {};
  }

  function handleViewInvoice(invoice: Invoice) {
    openWidgetPage('pending-invoice', DICE_PENDING_INVOICES_BASE, invoice.invoiceRef);
  }

  function handleDeclineInvoice(invoice: Invoice) {
    setActionSuccess(null);
    setDeclineTarget(invoice);
  }

  function handleRevertInvoice(invoice: Invoice) {
    setActionSuccess(null);
    setRevertTarget(invoice);
  }

  function handleActionSuccess(action: string) {
    setDeclineTarget(null);
    setRevertTarget(null);
    setActionSuccess(`Invoice ${action} successfully.`);
    handleFetch('all');
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-md">
      <div className="flex items-center justify-between border-b border-gray-100 bg-gradient-to-r from-slate-50 to-white px-6 py-5">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">{widgetName}</h3>
          <p className="mt-0.5 text-sm text-gray-500">{widgetDescription}</p>
        </div>
      </div>

      <div className="px-6 py-5">
        {!authenticated && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Please log in to Dice first using the button in the header.
          </div>
        )}

        <div className="mb-4 flex flex-wrap items-center gap-3">
          <button
            onClick={() => handleFetch('all')}
            disabled={fetching || !authenticated}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {fetching ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                Fetching...
              </span>
            ) : (
              'Fetch All'
            )}
          </button>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => handleFetch('topN')}
              disabled={fetching || !authenticated}
              className="rounded-lg border border-indigo-300 px-4 py-2 text-sm font-medium text-indigo-600 transition-colors hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Top
            </button>
            <input
              type="number"
              min={1}
              value={topNCount}
              onChange={(e) => setTopNCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="w-16 rounded-lg border border-gray-300 px-3 py-2 text-center text-sm text-gray-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>

        {actionSuccess && (
          <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {actionSuccess}
          </div>
        )}

        {fetchError && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {fetchError}
          </div>
        )}

        {invoices.length > 0 && (
          <div>
            <p className="mb-3 text-sm text-gray-500">
              {invoices.length} pending invoice{invoices.length !== 1 ? 's' : ''} found
            </p>
            <InvoiceTable
              invoices={invoices}
              onViewInDice={handleViewInvoice}
              onDecline={handleDeclineInvoice}
              onRevert={handleRevertInvoice}
              fetchInvoiceDetails={fetchInvoiceDetails}
            />
          </div>
        )}
      </div>

      {declineTarget && (
        <DeclineModal
          invoice={declineTarget}
          onClose={() => setDeclineTarget(null)}
          onSuccess={() => handleActionSuccess('declined')}
        />
      )}

      {revertTarget && (
        <RevertWorkflowModal
          invoice={revertTarget}
          onClose={() => setRevertTarget(null)}
          onSuccess={() => handleActionSuccess('reverted')}
        />
      )}
    </section>
  );
}
