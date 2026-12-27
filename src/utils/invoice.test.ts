import test from 'node:test';
import assert from 'node:assert/strict';
import {
  amountInWordsINR,
  buildOrderInvoice,
  buildSubscriptionInvoice,
  renderStandaloneInvoiceHtml,
} from './invoice';
import type { MilkSubscription, OrderRecord } from '../types';

const SAMPLE_ORDER: OrderRecord = {
  id: 'ord-abc123',
  userId: 'u-ramesh',
  items: [
    { title: 'Cow Milk', price: '₹50', image: '', quantity: 2 },
    { title: 'Fresh Paneer', price: '₹90', image: '', quantity: 1 },
  ],
  total: 205,
  address: 'Plot 12, <script>alert(1)</script> Suraram, Hyderabad',
  latitude: 17.5,
  longitude: 78.44,
  status: 'Delivered',
  timestamp: new Date(2026, 11, 20, 8, 0).getTime(),
  paymentMethod: 'UPI',
  paymentDetails: 'ramesh@upi',
  paymentStatus: 'Paid',
  transactionId: 'TXN77889',
};

const SAMPLE_SUB: MilkSubscription = {
  id: 'sub-999111',
  customerName: 'Anitha Reddy',
  customerEmail: 'anitha@example.com',
  phone: '+91 90001 44556',
  address: 'Flat 304, Kukatpally, Hyderabad',
  productId: 'cow-milk',
  productTitle: 'Cow Milk',
  unitPrice: 50,
  quantity: 2,
  frequency: 'daily',
  billingCycle: 'monthly',
  startDate: '2026-12-27',
  deliverySlot: 'Morning (5:30 – 7:00 AM)',
  status: 'Active',
  updatedAt: Date.now(),
};

test('buildOrderInvoice reconciles item subtotal and delivery fee', () => {
  const inv = buildOrderInvoice(SAMPLE_ORDER, { name: 'Ramesh Kumar', email: 'ramesh@example.com' });
  assert.equal(inv.invoiceNumber, 'JF-INV-ABC123');
  assert.equal(inv.subtotal, 190);
  assert.equal(inv.deliveryFee, 15);
  assert.equal(inv.grandTotal, 205);
  assert.equal(inv.payment.status, 'Paid');
  assert.equal(inv.customer.name, 'Ramesh Kumar');
});

test('buildSubscriptionInvoice calculates monthly 8% discount and zero delivery fee', () => {
  const inv = buildSubscriptionInvoice(SAMPLE_SUB, '2026-12-27');
  assert.equal(inv.invoiceNumber, 'JF-SUB-999111');
  assert.equal(inv.subtotal, 3000);
  assert.equal(inv.discountAmount, 240);
  assert.equal(inv.deliveryFee, 0);
  assert.equal(inv.grandTotal, 2760);
});

test('amountInWordsINR formats Indian currency numbers cleanly', () => {
  assert.equal(amountInWordsINR(0), 'Rupees Zero Only');
  assert.equal(amountInWordsINR(205), 'Rupees Two Hundred Five Only');
  assert.equal(amountInWordsINR(2760), 'Rupees Two Thousand Seven Hundred Sixty Only');
  assert.equal(amountInWordsINR(22185), 'Rupees Twenty Two Thousand One Hundred Eighty Five Only');
  assert.equal(amountInWordsINR(105000), 'Rupees One Lakh Five Thousand Only');
});

test('renderStandaloneInvoiceHtml escapes untrusted HTML and embeds Jaanu branding', () => {
  const inv = buildOrderInvoice(SAMPLE_ORDER, { name: 'Ramesh Kumar' });
  const html = renderStandaloneInvoiceHtml(inv, '/assets/icons/Janus_farms.jpeg');
  assert.ok(html.includes("Jaanu's Farm"));
  assert.ok(html.includes('JF-INV-ABC123'));
  assert.ok(html.includes('/assets/icons/Janus_farms.jpeg'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});
