import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMonthlyCalendarDays,
  calculateSubscriptionPricing,
  filterSubscriptions,
  formatFrequencyLabel,
  get7DayDeliveryStrip,
  getScheduledBottlesForDate,
  getUpcomingDeliveries,
  isDeliveryScheduledOn,
  shiftAlternateStartDate,
  summarizeSubscriptions,
  validateSubscriptionEdit,
} from './subscriptions';
import type { MilkSubscription } from '../types';

const BASE_SUB: MilkSubscription = {
  id: 'sub-1',
  customerName: 'Anitha Reddy',
  customerEmail: 'anitha@example.com',
  phone: '9876543210',
  address: 'Plot 8, Jubilee Hills, Hyderabad',
  productId: 'cow-milk',
  productTitle: 'Cow Milk',
  unitPrice: 50,
  quantity: 2,
  frequency: 'alternate_days',
  startDate: '2026-12-27',
  deliverySlot: 'Morning (5:30 – 7:00 AM)',
  status: 'Active',
  updatedAt: 1700000000000,
};

test('alternate-day delivery schedule handles month boundary accurately', () => {
  assert.equal(isDeliveryScheduledOn(BASE_SUB, '2026-12-26'), false); // before start
  assert.equal(isDeliveryScheduledOn(BASE_SUB, '2026-12-27'), true);  // day 0
  assert.equal(isDeliveryScheduledOn(BASE_SUB, '2026-12-28'), false); // day 1
  assert.equal(isDeliveryScheduledOn(BASE_SUB, '2026-12-29'), true);  // day 2
  assert.equal(isDeliveryScheduledOn(BASE_SUB, '2026-12-31'), true);  // day 4
  assert.equal(isDeliveryScheduledOn(BASE_SUB, '2027-01-01'), false); // day 5
  assert.equal(isDeliveryScheduledOn(BASE_SUB, '2027-01-02'), true);  // day 6
});

test('weekdays, weekends, daily, paused, and cancelled schedules behave correctly', () => {
  const daily: MilkSubscription = { ...BASE_SUB, id: 's-d', frequency: 'daily' };
  const weekdays: MilkSubscription = { ...BASE_SUB, id: 's-wd', frequency: 'weekdays' };
  const weekends: MilkSubscription = { ...BASE_SUB, id: 's-we', frequency: 'weekends' };
  const paused: MilkSubscription = { ...BASE_SUB, id: 's-p', status: 'Paused' };
  const cancelled: MilkSubscription = { ...BASE_SUB, id: 's-c', status: 'Cancelled' };

  // 2026-12-27 is Sunday, 2026-12-28 is Monday
  assert.equal(isDeliveryScheduledOn(daily, '2026-12-27'), true);
  assert.equal(isDeliveryScheduledOn(daily, '2026-12-28'), true);
  assert.equal(isDeliveryScheduledOn(weekdays, '2026-12-27'), false);
  assert.equal(isDeliveryScheduledOn(weekdays, '2026-12-28'), true);
  assert.equal(isDeliveryScheduledOn(weekends, '2026-12-27'), true);
  assert.equal(isDeliveryScheduledOn(weekends, '2026-12-28'), false);
  assert.equal(isDeliveryScheduledOn(paused, '2026-12-27'), false);
  assert.equal(isDeliveryScheduledOn(cancelled, '2026-12-27'), false);

  const windowPaused: MilkSubscription = {
    ...daily,
    pausedFrom: '2026-12-28',
    pausedUntil: '2026-12-30',
  };
  assert.equal(isDeliveryScheduledOn(windowPaused, '2026-12-27'), true);
  assert.equal(isDeliveryScheduledOn(windowPaused, '2026-12-29'), false);
  assert.equal(isDeliveryScheduledOn(windowPaused, '2026-12-31'), true);
});

test('custom day-by-day quantities control delivery schedule per weekday', () => {
  const custom: MilkSubscription = {
    ...BASE_SUB,
    frequency: 'custom_days',
    dailyQuantities: { 1: 2, 3: 1, 5: 3, 0: 0, 2: 0, 4: 0, 6: 0 },
  };
  // 2026-12-27 = Sun, 28 = Mon, 29 = Tue, 30 = Wed, 2027-01-01 = Fri
  assert.equal(getScheduledBottlesForDate(custom, '2026-12-27'), 0);
  assert.equal(getScheduledBottlesForDate(custom, '2026-12-28'), 2);
  assert.equal(getScheduledBottlesForDate(custom, '2026-12-29'), 0);
  assert.equal(getScheduledBottlesForDate(custom, '2026-12-30'), 1);
  assert.equal(getScheduledBottlesForDate(custom, '2027-01-01'), 3);
  assert.equal(formatFrequencyLabel('custom_days', '2026-12-27', undefined, custom.dailyQuantities), 'Day-by-Day (Mon:2 · Wed:1 · Fri:3)');
});

test('calculateSubscriptionPricing computes Daily 0%, Monthly 8%, and Annual 15% savings accurately', () => {
  const dailyPricing = calculateSubscriptionPricing({
    unitPrice: 50,
    quantity: 2,
    frequency: 'daily',
    billingCycle: 'monthly',
    startDate: '2026-12-27',
  });
  assert.equal(dailyPricing.discountPercent, 8);
  assert.equal(dailyPricing.monthlyDeliveries, 30);
  assert.equal(dailyPricing.monthlyBottles, 60);
  assert.equal(dailyPricing.monthlyBaseTotal, 3000);
  assert.equal(dailyPricing.monthlyTotal, 2760);
  assert.equal(dailyPricing.monthlySavings, 240);
  assert.equal(dailyPricing.annualDeliveries, 365);
  assert.equal(dailyPricing.annualBottles, 730);
  assert.equal(dailyPricing.annualBaseTotal, 36500);
  assert.equal(dailyPricing.annualTotal, 31025);
  assert.equal(dailyPricing.annualSavings, 5475);
  assert.equal(dailyPricing.monthlyBreakdown.length, 12);

  const cal = buildMonthlyCalendarDays(
    { frequency: 'daily', startDate: '2027-01-01', quantity: 2 },
    2027,
    0,
    50,
    'monthly'
  );
  assert.equal(cal.length, 31);
  assert.equal(cal[0].baseCost, 100);
  assert.equal(cal[0].discountedCost, 92);
});

test('shiftAlternateStartDate flips odd/even parity cleanly', () => {
  assert.equal(shiftAlternateStartDate('2026-12-31'), '2027-01-01');
  assert.equal(formatFrequencyLabel('alternate_days', '2026-12-27'), 'Alternate Days (Odd dates)');
  assert.equal(formatFrequencyLabel('alternate_days', '2026-12-28'), 'Alternate Days (Even dates)');
});

test('getUpcomingDeliveries and get7DayDeliveryStrip return exact schedule', () => {
  assert.deepEqual(getUpcomingDeliveries(BASE_SUB, '2026-12-27', 3), [
    '2026-12-27',
    '2026-12-29',
    '2026-12-31',
  ]);
  const strip = get7DayDeliveryStrip(BASE_SUB, '2026-12-27');
  assert.equal(strip.length, 7);
  assert.deepEqual(
    strip.map((d) => d.delivers),
    [true, false, true, false, true, false, true]
  );

  const pausedStrip = get7DayDeliveryStrip(
    { ...BASE_SUB, status: 'Paused', pausedFrom: '2026-12-27', pausedUntil: '2026-12-30' },
    '2026-12-27'
  );
  assert.equal(pausedStrip[0].paused, true);
  assert.equal(pausedStrip[0].delivers, false);
  assert.equal(pausedStrip[1].paused, false);
});

test('summarizeSubscriptions and filterSubscriptions compute accurate counts', () => {
  const subs: MilkSubscription[] = [
    BASE_SUB,
    {
      ...BASE_SUB,
      id: 'sub-2',
      customerName: 'Ramesh Kumar',
      productTitle: 'Buffalo Milk',
      unitPrice: 60,
      quantity: 1,
      frequency: 'daily',
      status: 'Active',
    },
    {
      ...BASE_SUB,
      id: 'sub-3',
      customerName: 'Priya Nair',
      status: 'Paused',
    },
  ];
  const summary = summarizeSubscriptions(subs, '2026-12-27');
  assert.equal(summary.total, 3);
  assert.equal(summary.active, 2);
  assert.equal(summary.paused, 1);
  assert.equal(summary.dueToday, 2);
  assert.equal(summary.bottlesToday, 3);
  assert.ok(summary.estimatedMonthlyRevenue > 0);

  assert.equal(filterSubscriptions(subs, 'buffalo', 'All', 'All').length, 1);
  assert.equal(filterSubscriptions(subs, '', 'Paused', 'All').length, 1);
  assert.equal(filterSubscriptions(subs, '', 'Active', 'alternate_days').length, 1);
});

test('validateSubscriptionEdit catches invalid quantities, empty custom days, and date ranges', () => {
  assert.equal(validateSubscriptionEdit({ quantity: 2, startDate: '2026-12-27' }), null);
  assert.ok(validateSubscriptionEdit({ quantity: 0, startDate: '2026-12-27' }));
  assert.ok(validateSubscriptionEdit({ quantity: 25, startDate: '2026-12-27' }));
  assert.ok(validateSubscriptionEdit({ quantity: 1, startDate: 'not-a-date' }));
  assert.ok(
    validateSubscriptionEdit({
      quantity: 1,
      startDate: '2026-12-27',
      frequency: 'custom_days',
      dailyQuantities: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
    })
  );
  assert.equal(
    validateSubscriptionEdit({
      quantity: 1,
      startDate: '2026-12-27',
      frequency: 'custom_days',
      dailyQuantities: { 0: 0, 1: 2, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 },
    }),
    null
  );
  assert.ok(
    validateSubscriptionEdit({
      quantity: 1,
      startDate: '2026-12-27',
      pausedFrom: '2026-12-30',
      pausedUntil: '2026-12-28',
    })
  );
});
