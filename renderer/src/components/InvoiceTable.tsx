import { useState } from 'react';
import type { Invoice } from '../types/widget';
import { ActionMenu } from './ActionMenu';
import { InvoicePreviewModal } from './InvoicePreviewModal';

interface InvoiceTableProps {
  invoices: Invoice[];
  onViewInDice: (invoice: Invoice) => void;
  onDecline?: (invoice: Invoice) => void;
  onRevert?: (invoice: Invoice) => void;
  fetchInvoiceDetails?: (invoice: Invoice) => Promise<Partial<Invoice>>;
}

const PAGE_SIZE = 10;

const STATUS_BADGE: Record<string, string> = {
  'PENDING': 'bg-yellow-50 text-yellow-700',
  'SETTLEMENT PENDING': 'bg-amber-50 text-amber-700',
  'POHOLD': 'bg-red-50 text-red-700',
  'APPROVED': 'bg-green-50 text-green-700',
  'PAID': 'bg-green-50 text-green-700',
  'REJECTED': 'bg-red-50 text-red-700',
};

function getStatusStyle(status: string): string {
  return STATUS_BADGE[status.toUpperCase()] ?? 'bg-gray-100 text-gray-600';
}

export function InvoiceTable({ invoices, onViewInDice, onDecline, onRevert, fetchInvoiceDetails }: InvoiceTableProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [fetchingDetailsFor, setFetchingDetailsFor] = useState<string | null>(null);

  if (invoices.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-gray-300 bg-white py-12 text-center">
        <p className="text-gray-400">No invoices found.</p>
      </div>
    );
  }

  const totalPages = Math.ceil(invoices.length / PAGE_SIZE);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const paginatedInvoices = invoices.slice(startIdx, startIdx + PAGE_SIZE);
  const showingFrom = startIdx + 1;
  const showingTo = Math.min(startIdx + PAGE_SIZE, invoices.length);

  function getPageNumbers(): (number | '...')[] {
    const pages: (number | '...')[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }
    pages.push(1);
    if (currentPage > 3) pages.push('...');
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (currentPage < totalPages - 2) pages.push('...');
    pages.push(totalPages);
    return pages;
  }

  async function handleView(inv: Invoice) {
    // #region agent log
    fetch('http://127.0.0.1:7360/ingest/8baac203-009e-461b-9e67-d2f567d081b4',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'d79c6f'},body:JSON.stringify({sessionId:'d79c6f',location:'renderer/src/components/InvoiceTable.tsx:handleView',message:'View clicked',data:{invoiceRef:inv.invoiceRef,viewId:inv.viewId,hasFetchInvoiceDetailsProp:typeof fetchInvoiceDetails==='function'},timestamp:Date.now(),runId:'pre',hypothesisId:'H1'})}).catch(()=>{});
    // #endregion
    if (!fetchInvoiceDetails) {
      setSelectedInvoice(inv);
      return;
    }

    if (!inv.viewId) {
      setSelectedInvoice(inv);
      return;
    }

    setFetchingDetailsFor(inv.viewId);
    try {
      const details = await fetchInvoiceDetails(inv);
      setSelectedInvoice({ ...inv, ...details });
    } catch {
      setSelectedInvoice(inv);
    } finally {
      setFetchingDetailsFor(null);
    }
  }

  return (
    <>
      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
            <tr>
              <th className="px-4 py-3 font-medium">Invoice Number</th>
              <th className="px-4 py-3 font-medium">Vendor</th>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">Amount</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-center font-medium">View</th>
              <th className="px-4 py-3 text-center font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {paginatedInvoices.map((inv, idx) => (
              <tr key={inv.invoiceRef || idx} className="transition-colors hover:bg-indigo-50/50">
                <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-900">
                  {inv.invoiceRef}
                </td>
                <td className="px-4 py-3 text-gray-600">{inv.businessName}</td>
                <td className="whitespace-nowrap px-4 py-3 text-gray-500">{inv.billDate}</td>
                <td className="whitespace-nowrap px-4 py-3 font-medium text-gray-900">{inv.amount}</td>
                <td className="px-4 py-3">
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${getStatusStyle(inv.status)}`}>
                    {inv.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  <button
                    onClick={() => handleView(inv)}
                    className="text-sm font-medium text-indigo-600 transition-colors hover:text-indigo-800"
                    disabled={!!fetchingDetailsFor && fetchingDetailsFor === inv.viewId}
                  >
                    {fetchingDetailsFor && fetchingDetailsFor === inv.viewId ? 'Loading…' : 'View'}
                  </button>
                </td>
                <td className="px-4 py-3 text-center">
                  <ActionMenu
                    onViewInDice={() => onViewInDice(inv)}
                    onDecline={onDecline ? () => onDecline(inv) : undefined}
                    onRevert={onRevert ? () => onRevert(inv) : undefined}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3">
          <p className="text-sm text-gray-500">
            Showing <span className="font-medium text-gray-700">{showingFrom}</span> to{' '}
            <span className="font-medium text-gray-700">{showingTo}</span> of{' '}
            <span className="font-medium text-gray-700">{invoices.length}</span> results
          </p>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="rounded-md px-2.5 py-1.5 text-sm text-gray-600 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>
            {getPageNumbers().map((page, i) =>
              page === '...' ? (
                <span key={`ellipsis-${i}`} className="px-1.5 text-sm text-gray-400">...</span>
              ) : (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  className={`min-w-[2rem] rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors ${
                    currentPage === page
                      ? 'bg-indigo-600 text-white'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {page}
                </button>
              ),
            )}
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="rounded-md px-2.5 py-1.5 text-sm text-gray-600 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
      </div>

      {selectedInvoice && (
        <InvoicePreviewModal
          invoice={selectedInvoice}
          onClose={() => setSelectedInvoice(null)}
        />
      )}
    </>
  );
}
