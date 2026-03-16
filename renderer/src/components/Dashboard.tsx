import { useState } from 'react';
import { useWidgetAPI } from '../hooks/useWidgetAPI';
import { InvoiceTable } from './InvoiceTable';
import { PendingInvoiceSection } from './PendingInvoiceSection';
import type { Invoice } from '../types/widget';

const DICE_INVOICES_BASE = 'https://corporate.dice.tech/app/invoices';

interface DashboardProps {
  authenticated: boolean;
}

export function Dashboard({ authenticated }: DashboardProps) {
  const { widgets, loading, runWidget, openWidgetPage } = useWidgetAPI();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [topNCount, setTopNCount] = useState<number>(5);

  const invoiceWidget = widgets.find((w) => w.config.id === 'invoice');
  const pendingInvoiceWidget = widgets.find((w) => w.config.id === 'pending-invoice');
  const bulkEmployeeWidget = widgets.find((w) => w.config.id === 'bulk-employee');

  async function handleFetchInvoices(mode: 'all' | 'topN') {
    setFetching(true);
    setFetchError(null);
    try {
      const result = await runWidget('invoice');
      if (Array.isArray(result)) {
        const all = result as Invoice[];
        setInvoices(mode === 'topN' ? all.slice(0, topNCount) : all);
      } else {
        setFetchError('Unexpected response format from invoice widget.');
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
    fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'d79c6f'},body:JSON.stringify({sessionId:'d79c6f',location:'renderer/src/components/Dashboard.tsx:fetchInvoiceDetails',message:'Calling runWidget(invoice) for details',data:{viewId:invoice.viewId},timestamp:Date.now(),runId:'pre',hypothesisId:'H2'})}).catch(()=>{});
    // #endregion
    const result = await runWidget('invoice', undefined, { viewId: invoice.viewId });
    // #region agent log
    fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'d79c6f'},body:JSON.stringify({sessionId:'d79c6f',location:'renderer/src/components/Dashboard.tsx:fetchInvoiceDetails',message:'runWidget(invoice) details returned',data:{type:typeof result,isObject:!!result&&typeof result==='object',keys:result&&typeof result==='object'?Object.keys(result as any).slice(0,20):[]},timestamp:Date.now(),runId:'pre',hypothesisId:'H7'})}).catch(()=>{});
    // #endregion
    return (result && typeof result === 'object') ? (result as Partial<Invoice>) : {};
  }

  function handleViewInvoice(invoice: Invoice) {
    openWidgetPage('invoice', DICE_INVOICES_BASE, invoice.invoiceRef);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* BULK EMPLOYEE WIDGET SECTION */}
      {bulkEmployeeWidget && (
        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-md">
          <div className="border-b border-gray-100 bg-gradient-to-r from-slate-50 to-white px-6 py-5">
            <h3 className="text-lg font-semibold text-gray-900">{bulkEmployeeWidget.config.name || 'Employee Management'}</h3>
            <p className="mt-0.5 text-sm text-gray-500">{bulkEmployeeWidget.config.description || 'Manage bulk employee actions'}</p>
          </div>

          <div className="px-6 py-5">
            {!authenticated && (
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Please log in to Dice first using the button in the header.
              </div>
            )}

            <div className="mb-4 flex flex-wrap items-center gap-3">
              <button
                onClick={() => runWidget('bulk-employee', undefined, { action: 'activate' })}
                disabled={!authenticated}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Activate Employees
              </button>
              <button
                onClick={() => runWidget('bulk-employee', undefined, { action: 'deactivate' })}
                disabled={!authenticated}
                className="rounded-lg bg-red-600 px-5 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Deactivate Employees
              </button>
            </div>
          </div>
        </section>
      )}

      {/* INVOICE WIDGET SECTION */}
      {invoiceWidget && (
        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-md">
          <div className="border-b border-gray-100 bg-gradient-to-r from-slate-50 to-white px-6 py-5">
            <h3 className="text-lg font-semibold text-gray-900">{invoiceWidget.config.name}</h3>
            <p className="mt-0.5 text-sm text-gray-500">{invoiceWidget.config.description}</p>
          </div>

          <div className="px-6 py-5">
            {!authenticated && (
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Please log in to Dice first using the button in the header.
              </div>
            )}

            <div className="mb-4 flex flex-wrap items-center gap-3">
              <button
                onClick={() => handleFetchInvoices('all')}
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
                  onClick={() => handleFetchInvoices('topN')}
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

            {fetchError && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {fetchError}
              </div>
            )}

            {invoices.length > 0 && (
              <div>
                <p className="mb-3 text-sm text-gray-500">
                  {invoices.length} invoice{invoices.length !== 1 ? 's' : ''} found
                </p>
                <InvoiceTable invoices={invoices} onViewInDice={handleViewInvoice} fetchInvoiceDetails={fetchInvoiceDetails} />
              </div>
            )}
          </div>
        </section>
      )}

      {/* PENDING INVOICE SECTION */}
      {pendingInvoiceWidget && (
        <PendingInvoiceSection
          widgetName={pendingInvoiceWidget.config.name}
          widgetDescription={pendingInvoiceWidget.config.description}
          authenticated={authenticated}
          runWidget={runWidget}
          openWidgetPage={openWidgetPage}
        />
      )}
    </div>
  );
}