import type { Invoice } from '../types/widget';

type InvoicePreviewModalProps = {
  invoice: Invoice;
  onClose: () => void;
};

function valueOrPlaceholder(value: unknown): string {
  if (value === null || value === undefined) return '—';
  const s = String(value).trim();
  return s.length > 0 ? s : '—';
}

export function InvoicePreviewModal({ invoice, onClose }: InvoicePreviewModalProps) {
  const vendorName = valueOrPlaceholder(invoice.businessName);
  const invoiceNumber = valueOrPlaceholder(invoice.invoiceRef);
  const invoiceDate = valueOrPlaceholder(invoice.billDate);
  const amount = valueOrPlaceholder(invoice.amount);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-gray-100 bg-gradient-to-r from-slate-50 to-white px-6 py-4">
          <div>
            <h3 className="text-base font-semibold text-gray-900">Invoice Preview</h3>
            <p className="mt-0.5 text-sm text-gray-500">
              {invoiceNumber}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close invoice preview"
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
          >
            Close
          </button>
        </div>

        <div className="grid gap-4 p-6 md:grid-cols-2">
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h4 className="text-sm font-semibold text-gray-900">Vendor Information</h4>
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-start justify-between gap-4">
                <span className="text-gray-500">Vendor Name</span>
                <span className="text-right font-medium text-gray-900">{vendorName}</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="text-gray-500">Vendor Code</span>
                <span className="text-right text-gray-700">—</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="text-gray-500">Email</span>
                <span className="text-right text-gray-700">—</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="text-gray-500">GSTIN</span>
                <span className="text-right text-gray-700">—</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="text-gray-500">PAN</span>
                <span className="text-right text-gray-700">—</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="text-gray-500">PAN Status</span>
                <span className="text-right text-gray-700">—</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="text-gray-500">IFSC</span>
                <span className="text-right text-gray-700">—</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="text-gray-500">Account Number</span>
                <span className="text-right text-gray-700">—</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="text-gray-500">Bank Name</span>
                <span className="text-right text-gray-700">—</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="text-gray-500">MSME / Udyam Number</span>
                <span className="text-right text-gray-700">—</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="text-gray-500">Composit Vendor</span>
                <span className="text-right text-gray-700">—</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="text-gray-500">Address</span>
                <span className="text-right text-gray-700">—</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h4 className="text-sm font-semibold text-gray-900">Invoice Details</h4>
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-start justify-between gap-4">
                <span className="text-gray-500">Invoice Date</span>
                <span className="text-right font-medium text-gray-900">{invoiceDate}</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="text-gray-500">Due Date</span>
                <span className="text-right text-gray-700">—</span>
              </div>
              <div className="flex items-start justify-between gap-4">
                <span className="text-gray-500">Invoice Number</span>
                <span className="text-right font-medium text-gray-900">{invoiceNumber}</span>
              </div>

              <div className="mt-5 rounded-xl bg-indigo-50 px-4 py-3">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm font-medium text-indigo-700">Amount</span>
                  <span className="text-base font-semibold text-indigo-900">{amount}</span>
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 px-4 py-3">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm font-medium text-gray-700">Total Payable Amount</span>
                  <span className="text-base font-semibold text-gray-900">{amount}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

