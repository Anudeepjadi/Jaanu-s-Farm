import React, { useEffect, useState } from 'react';
import { Download, Printer, X, CheckCircle2 } from 'lucide-react';
import {
  amountInWordsINR,
  renderStandaloneInvoiceHtml,
  type InvoiceData,
} from '../utils/invoice';

interface InvoiceModalProps {
  invoice: InvoiceData;
  onClose: () => void;
  onDownloaded?: (filename: string) => void;
}

async function fetchLogoDataUrl(): Promise<string> {
  try {
    const res = await fetch('/assets/icons/Janus_farms.jpeg');
    if (!res.ok) return '/assets/icons/Janus_farms.jpeg';
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(
          typeof reader.result === 'string'
            ? reader.result
            : '/assets/icons/Janus_farms.jpeg'
        );
      reader.onerror = () => resolve('/assets/icons/Janus_farms.jpeg');
      reader.readAsDataURL(blob);
    });
  } catch {
    return '/assets/icons/Janus_farms.jpeg';
  }
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  invoice,
  onClose,
  onDownloaded,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [downloadedName, setDownloadedName] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const logoDataUrl = await fetchLogoDataUrl();
      const html = renderStandaloneInvoiceHtml(invoice, logoDataUrl);
      const filename = `jaanus-farm-bill-${invoice.invoiceNumber.toLowerCase()}.html`;
      const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDownloadedName(filename);
      onDownloaded?.(filename);
    } finally {
      setDownloading(false);
    }
  };

  const statusBadge =
    invoice.payment.status === 'Paid'
      ? {
          label: 'PAID',
          cls: 'text-[#13361C] bg-[#ECF4EE] border-[#13361C]',
        }
      : invoice.payment.status === 'Refunded'
        ? {
            label: 'REFUNDED',
            cls: 'text-blue-700 bg-blue-50 border-blue-700',
          }
        : {
            label: 'COD PENDING',
            cls: 'text-[#8C6416] bg-[#FDF6E3] border-[#B68B38]',
          };

  return (
    <div
      className="fixed inset-0 z-[60] bg-[#0E2915]/65 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-6 jaanu-print-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[94vh] bg-[#FAF6EC] rounded-2xl border border-[#D9C79B] shadow-2xl flex flex-col overflow-hidden jaanu-print-shell"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Controls (hidden when printing) */}
        <div className="px-4 sm:px-5 py-3 bg-white border-b border-[#E3D7BC] flex items-center justify-between gap-2 shrink-0 no-print">
          <div className="min-w-0">
            <h2
              id="invoice-modal-title"
              className="font-display text-base sm:text-lg font-semibold text-[#13361C] truncate"
            >
              Premium Bill · {invoice.invoiceNumber}
            </h2>
            {downloadedName && (
              <p className="text-[11px] font-semibold text-[#5E8439] flex items-center gap-1 truncate">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Saved {downloadedName}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bill preview"
            className="p-1.5 rounded-full text-[#4F3017] hover:bg-[#FAF6EC] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable Heritage Bill Sheet */}
        <div className="p-3 sm:p-6 overflow-y-auto flex-1 jaanu-print-scroll">
          <article className="jaanu-print-bill bg-white rounded-2xl border-2 border-[#B68B38] shadow-md overflow-hidden">
            {/* Double-frame inner hairline */}
            <div className="border-b-[3px] border-[#B68B38] bg-gradient-to-br from-[#13361C] via-[#173F22] to-[#0E2915] text-[#FBF6E9] px-5 sm:px-7 py-5 sm:py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-full bg-white ring-2 ring-[#E6D4A3] shadow-lg overflow-hidden shrink-0 flex items-center justify-center">
                  <img
                    src="/assets/icons/Janus_farms.jpeg"
                    alt="Jaanu's Farm Logo"
                    className="w-full h-full object-contain scale-[1.06]"
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-2xl sm:text-[26px] font-bold leading-none tracking-tight text-white">
                    Jaanu&apos;s Farm
                  </h3>
                  <p className="text-xs text-[#E6D4A3] italic mt-1">
                    Pure as Mother&apos;s Milk
                  </p>
                  <p className="text-[11px] text-[#DCE5D8] mt-1">
                    Vaishnavi Nagar, Suraram, Hyderabad &middot; Fresh Farm Dairy
                  </p>
                </div>
              </div>

              <div className="sm:text-right border-t sm:border-t-0 border-white/15 pt-3 sm:pt-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#E6D4A3]">
                  {invoice.documentTitle}
                </p>
                <p className="text-lg sm:text-xl font-bold tabular-nums mt-0.5 text-white">
                  {invoice.invoiceNumber}
                </p>
                <p className="text-xs text-[#DCE5D8] tabular-nums mt-0.5">
                  Date: {invoice.issueDate}
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-7 space-y-5">
              {/* Billing Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pb-5 border-b border-[#E3D7BC]">
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#B68B38]">
                    Billed To
                  </p>
                  <p className="text-base font-bold text-[#13361C]">
                    {invoice.customer.name}
                  </p>
                  <p className="text-xs text-[#665B4B] leading-relaxed">
                    {invoice.customer.address}
                  </p>
                  {invoice.customer.phone && (
                    <p className="text-xs text-[#665B4B] tabular-nums">
                      {invoice.customer.phone}
                    </p>
                  )}
                  {invoice.customer.email && (
                    <p className="text-xs text-[#665B4B]">
                      {invoice.customer.email}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 text-xs sm:text-right">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#B68B38]">
                    Invoice &amp; Payment Details
                  </p>
                  <p className="text-[#665B4B]">
                    Reference:{' '}
                    <strong className="text-[#13361C] tabular-nums">
                      {invoice.referenceCode}
                    </strong>
                  </p>
                  {invoice.billingPeriod && (
                    <p className="text-[#665B4B]">
                      Period:{' '}
                      <strong className="text-[#13361C]">
                        {invoice.billingPeriod}
                      </strong>
                    </p>
                  )}
                  {invoice.deliverySlot && (
                    <p className="text-[#665B4B]">
                      Delivery Slot:{' '}
                      <strong className="text-[#13361C]">
                        {invoice.deliverySlot}
                      </strong>
                    </p>
                  )}
                  <p className="text-[#665B4B]">
                    Payment:{' '}
                    <strong className="text-[#13361C]">
                      {invoice.payment.details || invoice.payment.method}
                    </strong>
                  </p>
                  {invoice.payment.transactionId && (
                    <p className="text-[11px] font-mono text-[#665B4B] tabular-nums">
                      TXN: {invoice.payment.transactionId}
                    </p>
                  )}
                  <div className="pt-1">
                    <span
                      className={`inline-block px-3 py-0.5 rounded-full text-[10px] font-extrabold tracking-[0.08em] border ${statusBadge.cls}`}
                    >
                      {statusBadge.label}
                    </span>
                  </div>
                </div>
              </div>

              {/* Itemized Table */}
              <div className="overflow-x-auto rounded-xl border border-[#E3D7BC]">
                <table className="w-full min-w-[300px] border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="bg-[#FAF6EC] text-[#4F3017] text-[10px] sm:text-[11px] uppercase tracking-wider">
                      <th className="py-2.5 px-2.5 sm:px-3.5 font-bold border-b border-[#D9C79B]">
                        Item &amp; Description
                      </th>
                      <th className="py-2.5 px-2 sm:px-2.5 font-bold text-center border-b border-[#D9C79B] whitespace-nowrap">
                        Qty
                      </th>
                      <th className="py-2.5 px-2 sm:px-2.5 font-bold text-right border-b border-[#D9C79B] whitespace-nowrap">
                        Rate
                      </th>
                      <th className="py-2.5 px-2.5 sm:px-3.5 font-bold text-right border-b border-[#D9C79B] whitespace-nowrap">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE7D6]">
                    {invoice.items.map((item, idx) => (
                      <tr key={`${item.description}-${idx}`}>
                        <td className="py-3 px-2.5 sm:px-3.5">
                          <p className="font-bold text-[#13361C]">
                            {item.description}
                          </p>
                          {item.subtext && (
                            <p className="text-[11px] text-[#665B4B] mt-0.5">
                              {item.subtext}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-2 sm:px-2.5 text-center text-[#13361C] tabular-nums whitespace-nowrap">
                          {item.quantity} {item.unitLabel}
                        </td>
                        <td className="py-3 px-2 sm:px-2.5 text-right text-[#665B4B] tabular-nums whitespace-nowrap">
                          ₹{item.unitPrice.toFixed(2)}
                        </td>
                        <td className="py-3 px-2.5 sm:px-3.5 text-right font-bold text-[#4F3017] tabular-nums whitespace-nowrap">
                          ₹{item.amount.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals & Amount in Words */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pt-1">
                <div className="flex-1 min-w-0 space-y-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#B68B38]">
                      Amount in Words
                    </p>
                    <p className="text-xs font-semibold italic text-[#13361C] mt-0.5">
                      {amountInWordsINR(invoice.grandTotal)}
                    </p>
                  </div>
                  {invoice.notes && (
                    <p className="text-[11px] text-[#665B4B]">
                      <strong className="text-[#4F3017]">Note:</strong>{' '}
                      {invoice.notes}
                    </p>
                  )}
                </div>

                <div className="w-full sm:w-72 space-y-1.5 text-xs sm:text-sm tabular-nums shrink-0">
                  <div className="flex items-baseline justify-between gap-3 text-[#665B4B]">
                    <span>Subtotal</span>
                    <span className="whitespace-nowrap">₹{invoice.subtotal.toFixed(2)}</span>
                  </div>
                  {invoice.discountAmount > 0 && (
                    <div className="flex items-baseline justify-between gap-3 text-[#5E8439] font-semibold">
                      <span className="min-w-0">{invoice.discountLabel || 'Plan Discount'}</span>
                      <span className="whitespace-nowrap">−₹{invoice.discountAmount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex items-baseline justify-between gap-3 text-[#665B4B]">
                    <span>Delivery Fee</span>
                    <span className="whitespace-nowrap">
                      {invoice.deliveryFee === 0
                        ? 'FREE'
                        : `₹${invoice.deliveryFee.toFixed(2)}`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 mt-2 rounded-xl bg-[#13361C] text-[#FBF6E9] text-base font-bold border border-[#B68B38]/60">
                    <span className="whitespace-nowrap">Grand Total</span>
                    <span className="text-[#E6D4A3] whitespace-nowrap">
                      ₹{invoice.grandTotal.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Heritage Footer */}
              <div className="pt-4 mt-2 border-t border-dashed border-[#D9C79B] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[11px] text-[#665B4B]">
                <div>
                  <p className="font-bold text-[#13361C]">
                    Thank you for choosing Jaanu&apos;s Farm
                  </p>
                  <p>
                    100% pure farm dairy &middot; Zero preservatives &middot;
                    Chilled at 4&deg;C
                  </p>
                </div>
                <p className="sm:text-right text-[10px] italic">
                  Computer-generated bill &middot; No signature required
                </p>
              </div>
            </div>
          </article>
        </div>

        {/* Action Bar (hidden when printing) */}
        <div className="px-3 sm:px-5 py-3 bg-white border-t border-[#E3D7BC] flex items-center justify-end gap-2 sm:gap-2.5 shrink-0 no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-3 sm:px-4 py-2 rounded-xl border border-[#D9C79B] text-xs font-semibold text-[#4F3017] hover:bg-[#F4EDE0] whitespace-nowrap"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={downloading}
            className="px-3 sm:px-4 py-2 rounded-xl bg-[#F4EDE0] border border-[#D9C79B] text-xs font-bold text-[#13361C] hover:bg-[#EDE2C6] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#4F3017] shrink-0" />
            <span>
              {downloading ? 'Preparing...' : (
                <>
                  Download<span className="hidden sm:inline"> Bill</span>
                </>
              )}
            </span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="px-3 sm:px-4 py-2 rounded-xl bg-[#13361C] text-[#FBF6E9] text-xs font-bold hover:bg-[#0E2915] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-[#E6D4A3] shrink-0" />
            <span>
              Print<span className="hidden sm:inline"> / Save</span> PDF
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
