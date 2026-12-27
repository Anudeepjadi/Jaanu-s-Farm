import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMonthlyReportCsv,
  escapeCsvCell,
  filterOrdersByMonth,
  getAvailableReportMonths,
  getMonthKey,
  getReportFilename,
  summarizeMonthlyReport,
} from './reports';
import type { OrderRecord } from '../types';

const DEC_1 = new Date(2026, 11, 1, 8, 15, 0).getTime();
const DEC_5 = new Date(2026, 11, 5, 9, 45, 0).getTime();
const DEC_10 = new Date(2026, 11, 10, 7, 30, 0).getTime();
const NOV_20 = new Date(2026, 10, 20, 6, 50, 0).getTime();

const SAMPLE_ORDERS: OrderRecord[] = [
  {
    id: 'ord-dec002',
    userId: 'u-1',
    items: [
      { title: 'Cow Milk', price: '₹50', image: '', quantity: 2 },
      { title: 'Paneer', price: '₹90', image: '', quantity: 1 },
    ],
    total: 205,
    address: 'Plot 12, Road 3, "Green View", Hyderabad',
    latitude: 17.385,
    longitude: 78.4867,
    status: 'Delivered',
    timestamp: DEC_5,
    paymentMethod: 'UPI',
    paymentDetails: 'ramesh@upi',
    paymentStatus: 'Paid',
    transactionId: 'TXN1002',
  },
  {
    id: 'ord-dec001',
    userId: 'u-2',
    items: [{ title: 'Buffalo Milk', price: '₹60', image: '', quantity: 3 }],
    total: 195,
    address: '=HYPERLINK("http://evil")',
    latitude: 17.44,
    longitude: 78.39,
    status: 'On the Way',
    timestamp: DEC_1,
    paymentMethod: 'COD',
    paymentDetails: 'Cash on Delivery',
    paymentStatus: 'Pending',
    transactionId: 'COD1001',
  },
  {
    id: 'ord-dec003',
    userId: 'u-3',
    items: [{ title: 'Cow Milk', price: '₹50', image: '', quantity: 1 }],
    total: 65,
    address: 'Flat 4B, Suraram',
    latitude: 17.5,
    longitude: 78.45,
    status: 'Cancelled',
    timestamp: DEC_10,
    paymentMethod: 'Card',
    paymentDetails: 'Visa •••• 4582',
    paymentStatus: 'Refunded',
    transactionId: 'TXN1003',
  },
  {
    id: 'ord-nov001',
    userId: 'u-1',
    items: [{ title: 'Organic Milk', price: '₹70', image: '', quantity: 4 }],
    total: 280,
    address: 'Old order address',
    latitude: 17.38,
    longitude: 78.48,
    status: 'Delivered',
    timestamp: NOV_20,
    paymentMethod: 'UPI',
    paymentDetails: 'ramesh@upi',
    paymentStatus: 'Paid',
    transactionId: 'TXN0901',
  },
];

test('getMonthKey and getAvailableReportMonths sort descending and include current month', () => {
  assert.equal(getMonthKey(DEC_5), '2026-12');
  const months = getAvailableReportMonths(SAMPLE_ORDERS, new Date(2027, 0, 2));
  assert.deepEqual(months, ['2027-01', '2026-12', '2026-11']);
});

test('filterOrdersByMonth filters strictly to month and sorts ascending', () => {
  const decOrders = filterOrdersByMonth(SAMPLE_ORDERS, '2026-12');
  assert.equal(decOrders.length, 3);
  assert.deepEqual(
    decOrders.map((o) => o.id),
    ['ord-dec001', 'ord-dec002', 'ord-dec003']
  );
});

test('summarizeMonthlyReport excludes cancelled from gross sales and computes payment splits', () => {
  const summary = summarizeMonthlyReport(SAMPLE_ORDERS, '2026-12');
  assert.equal(summary.totalOrders, 3);
  assert.equal(summary.deliveredOrders, 1);
  assert.equal(summary.activeOrders, 1);
  assert.equal(summary.cancelledOrders, 1);
  assert.equal(summary.grossSales, 400);
  assert.equal(summary.collectedRevenue, 205);
  assert.equal(summary.pendingCodRevenue, 195);
  assert.equal(summary.refundedRevenue, 65);
  assert.equal(summary.totalUnitsSold, 6);
  assert.equal(summary.avgOrderValue, 200);
  assert.deepEqual(summary.topProducts, [
    { title: 'Buffalo Milk', units: 3, revenue: 180 },
    { title: 'Cow Milk', units: 2, revenue: 100 },
    { title: 'Paneer', units: 1, revenue: 90 },
  ]);
});

test('summarizeMonthlyReport handles empty month cleanly', () => {
  const summary = summarizeMonthlyReport(SAMPLE_ORDERS, '2025-01');
  assert.equal(summary.totalOrders, 0);
  assert.equal(summary.grossSales, 0);
  assert.equal(summary.avgOrderValue, 0);
  assert.deepEqual(summary.topProducts, []);
});

test('escapeCsvCell handles quoting and neutralizes formula injection', () => {
  assert.equal(escapeCsvCell('simple'), 'simple');
  assert.equal(escapeCsvCell('a, b'), '"a, b"');
  assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeCsvCell('@foo'), "'@foo");
  assert.equal(escapeCsvCell('-125'), '-125');
  assert.equal(escapeCsvCell(-42.5), '-42.5');
});

test('buildMonthlyReportCsv builds valid BOM-prefixed delivery, sales, and combined CSVs', () => {
  const deliveryCsv = buildMonthlyReportCsv(SAMPLE_ORDERS, '2026-12', 'delivery');
  assert.ok(deliveryCsv.startsWith('\uFEFFOrder Code,Order Date,Order Time'));
  assert.ok(deliveryCsv.includes('"Plot 12, Road 3, ""Green View"", Hyderabad"'));
  assert.ok(deliveryCsv.includes('"\'=HYPERLINK(""http://evil"")"'));
  assert.ok(!deliveryCsv.includes('Old order address'));

  const salesCsv = buildMonthlyReportCsv(SAMPLE_ORDERS, '2026-12', 'sales');
  assert.ok(salesCsv.includes('Gross Sales (INR),400'));
  assert.ok(salesCsv.includes('Buffalo Milk,3,180'));
  assert.ok(salesCsv.includes('TXN1002'));
  assert.ok(!salesCsv.includes('Old order address'));

  const combinedCsv = buildMonthlyReportCsv(SAMPLE_ORDERS, '2026-12', 'combined');
  assert.ok(combinedCsv.includes('Detailed Delivery & Sales Ledger'));
  assert.ok(combinedCsv.includes('TXN1002'));
  assert.ok(combinedCsv.includes('17.385'));
});

test('getReportFilename returns clean monthly filenames', () => {
  assert.equal(
    getReportFilename('2026-12', 'combined'),
    'jaanus-farm-monthly-report-2026-12.csv'
  );
  assert.equal(
    getReportFilename('2026-12', 'delivery'),
    'jaanus-farm-delivery-report-2026-12.csv'
  );
  assert.equal(
    getReportFilename('2026-12', 'sales'),
    'jaanus-farm-sales-report-2026-12.csv'
  );
});
