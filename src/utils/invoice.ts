import { formatOrderCode, type MilkSubscription, type OrderRecord, type PaymentStatus } from '../types';
import {
  calculateSubscriptionPricing,
  formatDisplayDate,
  formatFrequencyLabel,
  getTodayDateString,
} from './subscriptions';
import { parsePriceValue } from './reports';

export interface InvoiceLineItem {
  description: string;
  subtext?: string;
  quantity: number;
  unitLabel: string;
  unitPrice: number;
  amount: number;
}

export interface InvoiceData {
  invoiceNumber: string;
  documentTitle: string;
  referenceCode: string;
  issueDate: string;
  billingPeriod?: string;
  customer: {
    name: string;
    email?: string;
    phone?: string;
    address: string;
  };
  payment: {
    method: string;
    details?: string;
    transactionId?: string;
    status: PaymentStatus;
  };
  deliverySlot?: string;
  orderStatus?: string;
  items: InvoiceLineItem[];
  subtotal: number;
  discountAmount: number;
  discountLabel?: string;
  deliveryFee: number;
  handlingCharge: number;
  grandTotal: number;
  notes?: string;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatInvoiceDate(dateInput: number | string | Date): string {
  const date =
    dateInput instanceof Date
      ? dateInput
      : typeof dateInput === 'number'
        ? new Date(dateInput)
        : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function buildOrderInvoice(
  order: OrderRecord,
  customer?: { name?: string; email?: string; phone?: string }
): InvoiceData {
  const code = formatOrderCode(order.id);
  const shortSuffix = code.replace(/^ORD-/, '');
  const items: InvoiceLineItem[] = Array.isArray(order.items)
    ? order.items.map((item) => {
        const unitPrice = parsePriceValue(item.price);
        const qty = Number(item.quantity) || 1;
        return {
          description: item.title,
          quantity: qty,
          unitLabel: qty === 1 ? 'unit' : 'units',
          unitPrice,
          amount: roundMoney(unitPrice * qty),
        };
      })
    : [];

  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.amount, 0));
  const total = roundMoney(Number(order.total) || subtotal);
  const diff = roundMoney(total - subtotal);
  const deliveryFee = diff > 0 ? diff : 0;
  const discountAmount = diff < 0 ? Math.abs(diff) : 0;

  return {
    invoiceNumber: `JF-INV-${shortSuffix}`,
    documentTitle: 'Bill of Supply',
    referenceCode: code,
    issueDate: formatInvoiceDate(order.timestamp || Date.now()),
    customer: {
      name: customer?.name || `Customer (${order.userId.slice(0, 12)})`,
      email: customer?.email,
      phone: customer?.phone,
      address: order.address || 'Address on file',
    },
    payment: {
      method: order.paymentMethod || 'UPI',
      details: order.paymentDetails,
      transactionId: order.transactionId,
      status: order.paymentStatus || 'Paid',
    },
    orderStatus: order.status,
    items,
    subtotal,
    discountAmount,
    discountLabel: discountAmount > 0 ? 'Order Discount' : undefined,
    deliveryFee,
    handlingCharge: 0,
    grandTotal: total,
  };
}

export function buildSubscriptionInvoice(
  sub: MilkSubscription,
  nowDate: string = getTodayDateString()
): InvoiceData {
  const cycle = sub.billingCycle ?? 'monthly';
  const pricing = calculateSubscriptionPricing({
    unitPrice: sub.unitPrice,
    quantity: sub.quantity,
    frequency: sub.frequency,
    billingCycle: cycle,
    startDate: sub.startDate,
    dailyQuantities: sub.frequency === 'custom_days' ? sub.dailyQuantities : undefined,
  });

  const cycleLabel =
    cycle === 'annual' ? 'Annual Plan' : cycle === 'monthly' ? 'Monthly Plan' : 'Daily Plan';
  const scheduleLabel = formatFrequencyLabel(
    sub.frequency,
    sub.startDate,
    sub.customDays,
    sub.dailyQuantities
  );
  const cleanedId = sub.id
    .replace(/^sub[-_]?/i, '')
    .replace(/[^a-zA-Z0-9-]+/g, '')
    .toUpperCase();
  const idSuffix =
    cleanedId && cleanedId.length <= 16
      ? cleanedId
      : cleanedId.replace(/-/g, '').slice(-8) || 'PLAN01';

  const items: InvoiceLineItem[] = [
    {
      description: `${sub.productTitle} — ${cycleLabel}`,
      subtext: `${scheduleLabel} · ${pricing.selectedDeliveries} ${
        pricing.selectedDeliveries === 1 ? 'delivery' : 'deliveries'
      } starting ${formatDisplayDate(sub.startDate)}`,
      quantity: pricing.selectedBottles,
      unitLabel: pricing.selectedBottles === 1 ? 'bottle' : 'bottles',
      unitPrice: sub.unitPrice,
      amount: pricing.selectedBaseTotal,
    },
  ];

  const billingPeriod =
    cycle === 'annual'
      ? `12 Months (${pricing.selectedDaysInCycle} days from ${formatDisplayDate(sub.startDate)})`
      : cycle === 'monthly'
        ? `30 Days from ${formatDisplayDate(sub.startDate)}`
        : `Per Delivery (Starting ${formatDisplayDate(sub.startDate)})`;

  return {
    invoiceNumber: `JF-SUB-${idSuffix}`,
    documentTitle: 'Subscription Invoice',
    referenceCode: sub.id.toUpperCase(),
    issueDate: formatInvoiceDate(nowDate),
    billingPeriod,
    customer: {
      name: sub.customerName,
      email: sub.customerEmail,
      phone: sub.phone,
      address: sub.address,
    },
    payment: {
      method: 'Subscription Billing',
      details: `${cycleLabel} (${pricing.discountPercent}% savings)`,
      status: sub.status === 'Cancelled' ? 'Refunded' : 'Paid',
    },
    deliverySlot: sub.deliverySlot,
    orderStatus: sub.status,
    items,
    subtotal: pricing.selectedBaseTotal,
    discountAmount: pricing.selectedSavings,
    discountLabel:
      pricing.discountPercent > 0
        ? `${cycleLabel} Savings (${pricing.discountPercent}% off)`
        : undefined,
    deliveryFee: 0,
    handlingCharge: 0,
    grandTotal: pricing.selectedTotal,
    notes: sub.notes,
  };
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitsToWords(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o > 0 ? `${TENS[t]} ${ONES[o]}` : TENS[t];
}

function threeDigitsToWords(n: number): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  if (h === 0) return twoDigitsToWords(rest);
  if (rest === 0) return `${ONES[h]} Hundred`;
  return `${ONES[h]} Hundred ${twoDigitsToWords(rest)}`;
}

export function amountInWordsINR(amount: number): string {
  const rounded = Math.max(0, Math.round(amount));
  if (rounded === 0) return 'Rupees Zero Only';

  let n = rounded;
  const parts: string[] = [];

  const crore = Math.floor(n / 10000000);
  if (crore > 0) {
    parts.push(`${threeDigitsToWords(crore)} Crore`);
    n %= 10000000;
  }
  const lakh = Math.floor(n / 100000);
  if (lakh > 0) {
    parts.push(`${twoDigitsToWords(lakh)} Lakh`);
    n %= 100000;
  }
  const thousand = Math.floor(n / 1000);
  if (thousand > 0) {
    parts.push(`${twoDigitsToWords(thousand)} Thousand`);
    n %= 1000;
  }
  if (n > 0) {
    parts.push(threeDigitsToWords(n));
  }

  return `Rupees ${parts.join(' ')} Only`;
}

export function escapeHtml(raw: string | number | undefined | null): string {
  if (raw === undefined || raw === null) return '';
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderStandaloneInvoiceHtml(
  invoice: InvoiceData,
  logoSrc = '/assets/icons/Janus_farms.jpeg'
): string {
  const rowsHtml = invoice.items
    .map(
      (item) => `
      <tr>
        <td style="padding:12px 14px;border-bottom:1px solid #EFE7D6;">
          <div style="font-weight:700;color:#13361C;">${escapeHtml(item.description)}</div>
          ${item.subtext ? `<div style="font-size:11px;color:#665B4B;margin-top:2px;">${escapeHtml(item.subtext)}</div>` : ''}
        </td>
        <td style="padding:12px 10px;border-bottom:1px solid #EFE7D6;text-align:center;color:#13361C;white-space:nowrap;">${escapeHtml(item.quantity)} ${escapeHtml(item.unitLabel)}</td>
        <td style="padding:12px 10px;border-bottom:1px solid #EFE7D6;text-align:right;color:#665B4B;white-space:nowrap;">&#8377;${escapeHtml(item.unitPrice.toFixed(2))}</td>
        <td style="padding:12px 14px;border-bottom:1px solid #EFE7D6;text-align:right;font-weight:700;color:#4F3017;white-space:nowrap;">&#8377;${escapeHtml(item.amount.toFixed(2))}</td>
      </tr>`
    )
    .join('');

  const statusColor =
    invoice.payment.status === 'Paid'
      ? '#13361C'
      : invoice.payment.status === 'Refunded'
        ? '#1D4ED8'
        : '#8C6416';
  const statusBg =
    invoice.payment.status === 'Paid'
      ? '#ECF4EE'
      : invoice.payment.status === 'Refunded'
        ? '#EFF6FF'
        : '#FDF6E3';
  const statusLabel =
    invoice.payment.status === 'Pending'
      ? 'COD PENDING'
      : invoice.payment.status.toUpperCase();

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(invoice.invoiceNumber)} - Jaanu's Farm</title>
<style>
  body { margin:0; padding:24px; background:#FAF6EC; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; color:#1B241C; }
  .sheet { max-width:760px; margin:0 auto; background:#FFFFFF; border:2px solid #B68B38; border-radius:16px; overflow:hidden; box-shadow:0 12px 32px rgba(19,54,28,0.08); }
  @media print { body { background:#fff; padding:0; } .sheet { box-shadow:none; border-radius:0; } }
</style>
</head>
<body>
  <div class="sheet">
    <div style="background:#13361C;color:#FBF6E9;padding:24px 28px;border-bottom:3px solid #B68B38;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;">
      <div style="display:flex;align-items:center;gap:14px;">
        <img src="${escapeHtml(logoSrc)}" alt="Jaanu's Farm" style="width:68px;height:68px;border-radius:999px;background:#fff;object-fit:contain;border:2px solid #E6D4A3;" />
        <div>
          <div style="font-family:Georgia,serif;font-size:24px;font-weight:700;letter-spacing:-0.01em;">Jaanu's Farm</div>
          <div style="font-size:12px;color:#E6D4A3;font-style:italic;margin-top:2px;">Pure as Mother's Milk</div>
          <div style="font-size:11px;color:#DCE5D8;margin-top:4px;">Vaishnavi Nagar, Suraram, Hyderabad &middot; Fresh Farm Dairy</div>
        </div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#E6D4A3;font-weight:700;">${escapeHtml(invoice.documentTitle)}</div>
        <div style="font-size:18px;font-weight:700;margin-top:4px;">${escapeHtml(invoice.invoiceNumber)}</div>
        <div style="font-size:12px;color:#DCE5D8;margin-top:2px;">Date: ${escapeHtml(invoice.issueDate)}</div>
      </div>
    </div>

    <div style="padding:24px 28px;">
      <div style="display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;padding-bottom:18px;border-bottom:1px solid #E3D7BC;">
        <div style="flex:1;min-width:220px;">
          <div style="font-size:10px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#4F3017;">Billed To</div>
          <div style="font-size:15px;font-weight:700;color:#13361C;margin-top:4px;">${escapeHtml(invoice.customer.name)}</div>
          <div style="font-size:12px;color:#665B4B;margin-top:4px;line-height:1.5;">${escapeHtml(invoice.customer.address)}</div>
          ${invoice.customer.phone ? `<div style="font-size:12px;color:#665B4B;margin-top:3px;">${escapeHtml(invoice.customer.phone)}</div>` : ''}
          ${invoice.customer.email ? `<div style="font-size:12px;color:#665B4B;margin-top:2px;">${escapeHtml(invoice.customer.email)}</div>` : ''}
        </div>
        <div style="min-width:220px;text-align:left;">
          <div style="font-size:10px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#4F3017;">Invoice Details</div>
          <div style="font-size:12px;margin-top:5px;color:#665B4B;">Ref: <strong style="color:#13361C;">${escapeHtml(invoice.referenceCode)}</strong></div>
          ${invoice.billingPeriod ? `<div style="font-size:12px;margin-top:3px;color:#665B4B;">Period: <strong style="color:#13361C;">${escapeHtml(invoice.billingPeriod)}</strong></div>` : ''}
          ${invoice.deliverySlot ? `<div style="font-size:12px;margin-top:3px;color:#665B4B;">Slot: <strong style="color:#13361C;">${escapeHtml(invoice.deliverySlot)}</strong></div>` : ''}
          <div style="font-size:12px;margin-top:3px;color:#665B4B;">Payment: <strong style="color:#13361C;">${escapeHtml(invoice.payment.details || invoice.payment.method)}</strong></div>
          ${invoice.payment.transactionId ? `<div style="font-size:11px;margin-top:3px;color:#665B4B;font-family:monospace;">TXN: ${escapeHtml(invoice.payment.transactionId)}</div>` : ''}
          <div style="margin-top:8px;display:inline-block;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:0.06em;color:${statusColor};background:${statusBg};border:1px solid ${statusColor};">${escapeHtml(statusLabel)}</div>
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;margin-top:18px;font-size:13px;">
        <thead>
          <tr style="background:#FAF6EC;color:#4F3017;font-size:11px;text-transform:uppercase;letter-spacing:0.06em;">
            <th style="padding:10px 14px;text-align:left;border-bottom:1.5px solid #D9C79B;">Item &amp; Description</th>
            <th style="padding:10px;text-align:center;border-bottom:1.5px solid #D9C79B;">Qty</th>
            <th style="padding:10px;text-align:right;border-bottom:1.5px solid #D9C79B;">Rate</th>
            <th style="padding:10px 14px;text-align:right;border-bottom:1.5px solid #D9C79B;">Amount</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

      <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:20px;flex-wrap:wrap;margin-top:20px;">
        <div style="flex:1;min-width:220px;">
          <div style="font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#4F3017;">Amount in Words</div>
          <div style="font-size:12px;font-weight:600;color:#13361C;margin-top:3px;font-style:italic;">${escapeHtml(amountInWordsINR(invoice.grandTotal))}</div>
          ${invoice.notes ? `<div style="font-size:11px;color:#665B4B;margin-top:8px;">Note: ${escapeHtml(invoice.notes)}</div>` : ''}
        </div>
        <div style="width:280px;font-size:13px;">
          <div style="display:flex;justify-content:space-between;gap:12px;padding:4px 0;color:#665B4B;"><span>Subtotal</span><span style="white-space:nowrap;">&#8377;${escapeHtml(invoice.subtotal.toFixed(2))}</span></div>
          ${invoice.discountAmount > 0 ? `<div style="display:flex;justify-content:space-between;gap:12px;padding:4px 0;color:#5E8439;font-weight:600;"><span>${escapeHtml(invoice.discountLabel || 'Savings')}</span><span style="white-space:nowrap;">-&#8377;${escapeHtml(invoice.discountAmount.toFixed(2))}</span></div>` : ''}
          <div style="display:flex;justify-content:space-between;gap:12px;padding:4px 0;color:#665B4B;"><span>Delivery Fee</span><span style="white-space:nowrap;">${invoice.deliveryFee === 0 ? 'FREE' : `&#8377;${escapeHtml(invoice.deliveryFee.toFixed(2))}`}</span></div>
          <div style="display:flex;justify-content:space-between;gap:12px;padding:10px 12px;margin-top:8px;border-radius:10px;background:#13361C;color:#FBF6E9;font-size:16px;font-weight:700;"><span style="white-space:nowrap;">Total</span><span style="color:#E6D4A3;white-space:nowrap;">&#8377;${escapeHtml(invoice.grandTotal.toFixed(2))}</span></div>
        </div>
      </div>

      <div style="margin-top:26px;padding-top:14px;border-top:1px dashed #D9C79B;text-align:center;font-size:11px;color:#665B4B;">
        <div style="font-weight:700;color:#13361C;">Thank you for choosing Jaanu's Farm</div>
        <div style="margin-top:2px;">Fresh farm dairy &middot; Zero preservatives &middot; Computer-generated bill, no signature required.</div>
      </div>
    </div>
  </div>
</body>
</html>`;
}
