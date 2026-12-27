import { formatOrderCode, type OrderRecord } from '../types';

export type ReportType = 'combined' | 'delivery' | 'sales';

export interface ProductSalesRow {
  title: string;
  units: number;
  revenue: number;
}

export interface MonthlyReportSummary {
  monthKey: string;
  monthLabel: string;
  totalOrders: number;
  deliveredOrders: number;
  activeOrders: number;
  cancelledOrders: number;
  grossSales: number;
  collectedRevenue: number;
  pendingCodRevenue: number;
  refundedRevenue: number;
  totalUnitsSold: number;
  avgOrderValue: number;
  topProducts: ProductSalesRow[];
}

export function getMonthKey(timestamp: number): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  if (monthIndex < 0 || monthIndex > 11) return monthKey;
  return new Date(year, monthIndex, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function getAvailableReportMonths(
  orders: OrderRecord[],
  now: Date = new Date()
): string[] {
  const set = new Set<string>();
  set.add(getMonthKey(now.getTime()));
  for (const order of orders) {
    if (typeof order.timestamp === 'number' && Number.isFinite(order.timestamp)) {
      set.add(getMonthKey(order.timestamp));
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function filterOrdersByMonth(
  orders: OrderRecord[],
  monthKey: string
): OrderRecord[] {
  return orders
    .filter(
      (o) =>
        typeof o.timestamp === 'number' &&
        Number.isFinite(o.timestamp) &&
        getMonthKey(o.timestamp) === monthKey
    )
    .sort((a, b) => a.timestamp - b.timestamp);
}

export function parsePriceValue(rawPrice: string | number | undefined): number {
  if (typeof rawPrice === 'number') {
    return Number.isFinite(rawPrice) ? rawPrice : 0;
  }
  if (!rawPrice) return 0;
  const cleaned = rawPrice.replace(/[^0-9.-]/g, '');
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function countOrderUnits(order: OrderRecord): number {
  if (!Array.isArray(order.items)) return 0;
  return order.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
}

export function formatOrderItemsSummary(order: OrderRecord): string {
  if (!Array.isArray(order.items) || order.items.length === 0) return '';
  return order.items
    .map((item) => `${item.title} x${Number(item.quantity) || 0}`)
    .join('; ');
}

export function summarizeMonthlyReport(
  orders: OrderRecord[],
  monthKey: string
): MonthlyReportSummary {
  const monthOrders = filterOrdersByMonth(orders, monthKey);
  let deliveredOrders = 0;
  let activeOrders = 0;
  let cancelledOrders = 0;
  let grossSales = 0;
  let collectedRevenue = 0;
  let pendingCodRevenue = 0;
  let refundedRevenue = 0;
  let totalUnitsSold = 0;

  const productMap = new Map<string, ProductSalesRow>();

  for (const order of monthOrders) {
    const orderTotal = Number(order.total) || 0;
    const paymentStatus = order.paymentStatus ?? 'Paid';

    if (order.status === 'Cancelled') {
      cancelledOrders += 1;
      if (paymentStatus === 'Refunded') {
        refundedRevenue += orderTotal;
      }
      continue;
    }

    if (order.status === 'Delivered') {
      deliveredOrders += 1;
    } else {
      activeOrders += 1;
    }

    grossSales += orderTotal;
    if (paymentStatus === 'Pending') {
      pendingCodRevenue += orderTotal;
    } else if (paymentStatus === 'Refunded') {
      refundedRevenue += orderTotal;
    } else {
      collectedRevenue += orderTotal;
    }

    if (Array.isArray(order.items)) {
      for (const item of order.items) {
        const qty = Number(item.quantity) || 0;
        const unitPrice = parsePriceValue(item.price);
        totalUnitsSold += qty;
        const existing = productMap.get(item.title);
        if (existing) {
          existing.units += qty;
          existing.revenue += qty * unitPrice;
        } else {
          productMap.set(item.title, {
            title: item.title,
            units: qty,
            revenue: qty * unitPrice,
          });
        }
      }
    }
  }

  const nonCancelledCount = monthOrders.length - cancelledOrders;
  const avgOrderValue =
    nonCancelledCount > 0 ? Math.round((grossSales / nonCancelledCount) * 100) / 100 : 0;

  const topProducts = Array.from(productMap.values()).sort(
    (a, b) => b.revenue - a.revenue || b.units - a.units || a.title.localeCompare(b.title)
  );

  return {
    monthKey,
    monthLabel: formatMonthLabel(monthKey),
    totalOrders: monthOrders.length,
    deliveredOrders,
    activeOrders,
    cancelledOrders,
    grossSales: Math.round(grossSales * 100) / 100,
    collectedRevenue: Math.round(collectedRevenue * 100) / 100,
    pendingCodRevenue: Math.round(pendingCodRevenue * 100) / 100,
    refundedRevenue: Math.round(refundedRevenue * 100) / 100,
    totalUnitsSold,
    avgOrderValue,
    topProducts,
  };
}

function isPlainNumberString(value: string): boolean {
  return /^-?\d+(\.\d+)?$/.test(value);
}

/**
 * Escapes a single CSV cell following RFC 4180 and neutralizes spreadsheet formula injection.
 */
export function escapeCsvCell(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '';
  let str = String(value);
  if (
    typeof value === 'string' &&
    str.length > 0 &&
    /^[=+\-@\t\r]/.test(str) &&
    !isPlainNumberString(str)
  ) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsvLine(cells: Array<string | number | undefined | null>): string {
  return cells.map(escapeCsvCell).join(',');
}

export function formatReportDate(timestamp: number): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatReportTime(timestamp: number): string {
  const d = new Date(timestamp);
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function getReportFilename(monthKey: string, reportType: ReportType): string {
  const safeMonth = /^\d{4}-\d{2}$/.test(monthKey) ? monthKey : 'all';
  if (reportType === 'delivery') {
    return `jaanus-farm-delivery-report-${safeMonth}.csv`;
  }
  if (reportType === 'sales') {
    return `jaanus-farm-sales-report-${safeMonth}.csv`;
  }
  return `jaanus-farm-monthly-report-${safeMonth}.csv`;
}

export function buildMonthlyReportCsv(
  orders: OrderRecord[],
  monthKey: string,
  reportType: ReportType
): string {
  const monthOrders = filterOrdersByMonth(orders, monthKey);
  const summary = summarizeMonthlyReport(orders, monthKey);
  const lines: string[] = [];

  if (reportType === 'delivery') {
    lines.push(
      toCsvLine([
        'Order Code',
        'Order Date',
        'Order Time',
        'Customer ID',
        'Delivery Address',
        'Latitude',
        'Longitude',
        'Items',
        'Total Units',
        'Order Status',
        'Order Total (INR)',
        'Payment Status',
      ])
    );

    for (const order of monthOrders) {
      lines.push(
        toCsvLine([
          formatOrderCode(order.id),
          formatReportDate(order.timestamp),
          formatReportTime(order.timestamp),
          order.userId,
          order.address,
          order.latitude,
          order.longitude,
          formatOrderItemsSummary(order),
          countOrderUnits(order),
          order.status,
          Number(order.total) || 0,
          order.paymentStatus ?? 'Paid',
        ])
      );
    }

    return `\uFEFF${lines.join('\r\n')}\r\n`;
  }

  // Sales & Combined reports begin with a clean executive summary
  lines.push(toCsvLine(["Jaanu's Farm - Monthly Report Summary"]));
  lines.push(toCsvLine(['Metric', 'Value']));
  lines.push(toCsvLine(['Report Type', reportType === 'sales' ? 'Sales Report' : 'Combined Delivery & Sales Report']));
  lines.push(toCsvLine(['Month', `${summary.monthLabel} (${summary.monthKey})`]));
  lines.push(toCsvLine(['Total Orders', summary.totalOrders]));
  lines.push(toCsvLine(['Delivered Orders', summary.deliveredOrders]));
  lines.push(toCsvLine(['Active Orders', summary.activeOrders]));
  lines.push(toCsvLine(['Cancelled Orders', summary.cancelledOrders]));
  lines.push(toCsvLine(['Total Units Sold', summary.totalUnitsSold]));
  lines.push(toCsvLine(['Gross Sales (INR)', summary.grossSales]));
  lines.push(toCsvLine(['Collected Revenue (INR)', summary.collectedRevenue]));
  lines.push(toCsvLine(['Pending COD Revenue (INR)', summary.pendingCodRevenue]));
  lines.push(toCsvLine(['Refunded Revenue (INR)', summary.refundedRevenue]));
  lines.push(toCsvLine(['Average Order Value (INR)', summary.avgOrderValue]));
  lines.push('');

  lines.push(toCsvLine(['Product Breakdown']));
  lines.push(toCsvLine(['Product', 'Units Sold', 'Item Revenue (INR)']));
  for (const product of summary.topProducts) {
    lines.push(
      toCsvLine([product.title, product.units, Math.round(product.revenue * 100) / 100])
    );
  }
  lines.push('');

  if (reportType === 'sales') {
    lines.push(toCsvLine(['Sales Transactions']));
    lines.push(
      toCsvLine([
        'Order Code',
        'Order Date',
        'Order Time',
        'Order Status',
        'Payment Method',
        'Payment Details',
        'Transaction ID',
        'Payment Status',
        'Items',
        'Total Units',
        'Order Total (INR)',
      ])
    );
    for (const order of monthOrders) {
      lines.push(
        toCsvLine([
          formatOrderCode(order.id),
          formatReportDate(order.timestamp),
          formatReportTime(order.timestamp),
          order.status,
          order.paymentMethod ?? '',
          order.paymentDetails ?? '',
          order.transactionId ?? '',
          order.paymentStatus ?? 'Paid',
          formatOrderItemsSummary(order),
          countOrderUnits(order),
          Number(order.total) || 0,
        ])
      );
    }
  } else {
    lines.push(toCsvLine(['Detailed Delivery & Sales Ledger']));
    lines.push(
      toCsvLine([
        'Order Code',
        'Order Date',
        'Order Time',
        'Customer ID',
        'Delivery Address',
        'Latitude',
        'Longitude',
        'Items',
        'Total Units',
        'Order Status',
        'Payment Method',
        'Payment Details',
        'Transaction ID',
        'Payment Status',
        'Order Total (INR)',
      ])
    );
    for (const order of monthOrders) {
      lines.push(
        toCsvLine([
          formatOrderCode(order.id),
          formatReportDate(order.timestamp),
          formatReportTime(order.timestamp),
          order.userId,
          order.address,
          order.latitude,
          order.longitude,
          formatOrderItemsSummary(order),
          countOrderUnits(order),
          order.status,
          order.paymentMethod ?? '',
          order.paymentDetails ?? '',
          order.transactionId ?? '',
          order.paymentStatus ?? 'Paid',
          Number(order.total) || 0,
        ])
      );
    }
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

export function triggerCsvDownload(csv: string, filename: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
