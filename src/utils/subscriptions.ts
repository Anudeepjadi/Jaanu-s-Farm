import type {
  DeliverySlot,
  MilkSubscription,
  SubscriptionBillingCycle,
  SubscriptionFrequency,
  SubscriptionStatus,
} from '../types';

export const DELIVERY_SLOTS: DeliverySlot[] = [
  'Morning (5:30 – 7:00 AM)',
  'Morning (7:00 – 8:30 AM)',
  'Evening (5:30 – 7:00 PM)',
];

export const FREQUENCY_OPTIONS: Array<{
  value: SubscriptionFrequency;
  label: string;
  shortLabel: string;
}> = [
  { value: 'daily', label: 'Daily', shortLabel: 'Daily' },
  { value: 'alternate_days', label: 'Alternate Days', shortLabel: 'Alt Days' },
  { value: 'weekdays', label: 'Weekdays (Mon–Fri)', shortLabel: 'Weekdays' },
  { value: 'weekends', label: 'Weekends (Sat–Sun)', shortLabel: 'Weekends' },
  { value: 'custom_days', label: 'Day-by-Day Custom', shortLabel: 'Day-by-Day' },
];

export const BILLING_PLANS: Array<{
  cycle: SubscriptionBillingCycle;
  label: string;
  discountPercent: number;
  tagline: string;
  badge?: string;
}> = [
  {
    cycle: 'daily',
    label: 'Daily',
    discountPercent: 0,
    tagline: 'Pay per delivery day',
  },
  {
    cycle: 'monthly',
    label: 'Monthly',
    discountPercent: 8,
    tagline: 'Save 8% on every month',
    badge: 'Popular',
  },
  {
    cycle: 'annual',
    label: 'Annual',
    discountPercent: 15,
    tagline: 'Save 15% all year',
    badge: 'Best Value',
  },
];

/** Display order Monday → Sunday with JS Date.getDay() values. */
export const WEEKDAY_ORDER: Array<{ day: number; short: string; label: string }> = [
  { day: 1, short: 'Mon', label: 'Monday' },
  { day: 2, short: 'Tue', label: 'Tuesday' },
  { day: 3, short: 'Wed', label: 'Wednesday' },
  { day: 4, short: 'Thu', label: 'Thursday' },
  { day: 5, short: 'Fri', label: 'Friday' },
  { day: 6, short: 'Sat', label: 'Saturday' },
  { day: 0, short: 'Sun', label: 'Sunday' },
];

export function getCycleDiscountPercent(cycle: SubscriptionBillingCycle): number {
  return BILLING_PLANS.find((p) => p.cycle === cycle)?.discountPercent ?? 0;
}

export function getEffectiveUnitPrice(
  unitPrice: number,
  cycle: SubscriptionBillingCycle
): number {
  const discount = getCycleDiscountPercent(cycle);
  return Math.round(unitPrice * (1 - discount / 100) * 100) / 100;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function parseLocalDate(dateStr: string | undefined): Date | null {
  if (!dateStr) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayDateString(now: Date = new Date()): string {
  return formatLocalDate(now);
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) return dateStr;
  const next = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate() + days);
  return formatLocalDate(next);
}

export function formatDisplayDate(dateStr: string | undefined): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) return '—';
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function diffDaysLocal(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcA - utcB) / MS_PER_DAY);
}

export function isDateWithinPauseWindow(
  sub: MilkSubscription,
  dateStr: string
): boolean {
  if (sub.status === 'Paused') {
    if (sub.pausedUntil && dateStr > sub.pausedUntil) {
      return false;
    }
    if (sub.pausedFrom && dateStr < sub.pausedFrom) {
      return false;
    }
    return true;
  }
  if (sub.pausedFrom && sub.pausedUntil) {
    return dateStr >= sub.pausedFrom && dateStr <= sub.pausedUntil;
  }
  return false;
}

export function matchesFrequencyPattern(
  sub: Pick<MilkSubscription, 'frequency' | 'startDate' | 'customDays' | 'dailyQuantities'>,
  dateStr: string
): boolean {
  const target = parseLocalDate(dateStr);
  const start = parseLocalDate(sub.startDate);
  if (!target || !start) return false;
  if (diffDaysLocal(target, start) < 0) return false;

  switch (sub.frequency) {
    case 'daily':
      return true;
    case 'alternate_days':
      return diffDaysLocal(target, start) % 2 === 0;
    case 'weekdays': {
      const dow = target.getDay();
      return dow >= 1 && dow <= 5;
    }
    case 'weekends': {
      const dow = target.getDay();
      return dow === 0 || dow === 6;
    }
    case 'custom_days': {
      const dow = target.getDay();
      if (sub.dailyQuantities && Object.prototype.hasOwnProperty.call(sub.dailyQuantities, dow)) {
        return (Number(sub.dailyQuantities[dow]) || 0) > 0;
      }
      return Array.isArray(sub.customDays) ? sub.customDays.includes(dow) : false;
    }
    default:
      return false;
  }
}

export function getScheduledBottlesForDate(
  sub: Pick<
    MilkSubscription,
    'frequency' | 'startDate' | 'quantity' | 'customDays' | 'dailyQuantities'
  >,
  dateStr: string
): number {
  if (!matchesFrequencyPattern(sub, dateStr)) return 0;
  if (sub.frequency === 'custom_days' && sub.dailyQuantities) {
    const target = parseLocalDate(dateStr);
    if (!target) return 0;
    const qty = Number(sub.dailyQuantities[target.getDay()]);
    return Number.isFinite(qty) && qty > 0 ? Math.round(qty) : 0;
  }
  return Math.max(0, Math.round(Number(sub.quantity) || 0));
}

export function isDeliveryScheduledOn(
  sub: MilkSubscription,
  dateStr: string
): boolean {
  if (sub.status === 'Cancelled') return false;
  if (!matchesFrequencyPattern(sub, dateStr)) return false;
  if (sub.status === 'Paused') return false;
  if (isDateWithinPauseWindow(sub, dateStr)) return false;
  return true;
}

export function getAlternateDayLabel(startDate: string): string {
  const start = parseLocalDate(startDate);
  if (!start) return 'Alternate Days';
  const parity = start.getDate() % 2 === 1 ? 'Odd dates' : 'Even dates';
  return `Alternate Days (${parity})`;
}

export function formatCustomDaysSummary(
  customDays?: number[],
  dailyQuantities?: Record<number, number>
): string {
  const active = WEEKDAY_ORDER.filter((d) => {
    if (dailyQuantities && Object.prototype.hasOwnProperty.call(dailyQuantities, d.day)) {
      return (Number(dailyQuantities[d.day]) || 0) > 0;
    }
    return Array.isArray(customDays) && customDays.includes(d.day);
  });
  if (active.length === 0) return 'No days selected';
  return active
    .map((d) => {
      const qty =
        dailyQuantities && Object.prototype.hasOwnProperty.call(dailyQuantities, d.day)
          ? Number(dailyQuantities[d.day]) || 0
          : null;
      return qty !== null ? `${d.short}:${qty}` : d.short;
    })
    .join(' · ');
}

export function formatFrequencyLabel(
  frequency: SubscriptionFrequency,
  startDate?: string,
  customDays?: number[],
  dailyQuantities?: Record<number, number>
): string {
  switch (frequency) {
    case 'daily':
      return 'Daily';
    case 'alternate_days':
      return startDate ? getAlternateDayLabel(startDate) : 'Alternate Days';
    case 'weekdays':
      return 'Weekdays (Mon–Fri)';
    case 'weekends':
      return 'Weekends (Sat–Sun)';
    case 'custom_days':
      return `Day-by-Day (${formatCustomDaysSummary(customDays, dailyQuantities)})`;
    default:
      return frequency;
  }
}

export function shiftAlternateStartDate(startDate: string): string {
  return addDaysToDateString(startDate, 1);
}

export function getUpcomingDeliveries(
  sub: MilkSubscription,
  fromDateStr: string,
  count = 4
): string[] {
  if (sub.status !== 'Active' || count <= 0) return [];
  const startCheck = fromDateStr >= sub.startDate ? fromDateStr : sub.startDate;
  const results: string[] = [];
  for (let offset = 0; offset < 90 && results.length < count; offset += 1) {
    const candidate = addDaysToDateString(startCheck, offset);
    if (isDeliveryScheduledOn(sub, candidate)) {
      results.push(candidate);
    }
  }
  return results;
}

export interface ScheduleStripDay {
  dateStr: string;
  dayShort: string;
  dayNum: string;
  delivers: boolean;
  paused: boolean;
  isToday: boolean;
}

export function get7DayDeliveryStrip(
  sub: MilkSubscription,
  todayStr: string
): ScheduleStripDay[] {
  const days: ScheduleStripDay[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const dateStr = addDaysToDateString(todayStr, offset);
    const parsed = parseLocalDate(dateStr)!;
    const matchesPattern = matchesFrequencyPattern(sub, dateStr);
    const paused =
      sub.status !== 'Cancelled' &&
      matchesPattern &&
      (sub.status === 'Paused' || isDateWithinPauseWindow(sub, dateStr));
    const delivers = sub.status === 'Active' && matchesPattern && !paused;
    days.push({
      dateStr,
      dayShort: parsed.toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 2),
      dayNum: String(parsed.getDate()),
      delivers,
      paused,
      isToday: offset === 0,
    });
  }
  return days;
}

export function estimateMonthlyDeliveries(
  sub: MilkSubscription,
  referenceDateStr: string
): number {
  if (sub.status === 'Cancelled') return 0;
  const ref = parseLocalDate(referenceDateStr);
  if (!ref) return 0;
  const year = ref.getFullYear();
  const month = ref.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  let count = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateStr = formatLocalDate(new Date(year, month, day));
    if (matchesFrequencyPattern(sub, dateStr)) {
      count += 1;
    }
  }
  return count;
}

export interface SubscriptionSummary {
  total: number;
  active: number;
  paused: number;
  cancelled: number;
  dueToday: number;
  bottlesToday: number;
  estimatedMonthlyRevenue: number;
}

export function summarizeSubscriptions(
  subscriptions: MilkSubscription[],
  todayStr: string
): SubscriptionSummary {
  let active = 0;
  let paused = 0;
  let cancelled = 0;
  let dueToday = 0;
  let bottlesToday = 0;
  let estimatedMonthlyRevenue = 0;

  for (const sub of subscriptions) {
    if (sub.status === 'Active') {
      active += 1;
      if (isDeliveryScheduledOn(sub, todayStr)) {
        dueToday += 1;
        bottlesToday += getScheduledBottlesForDate(sub, todayStr);
      }
      const ref = parseLocalDate(todayStr);
      if (ref) {
        const year = ref.getFullYear();
        const month = ref.getMonth();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const unit = sub.effectiveUnitPrice ?? sub.unitPrice;
        for (let day = 1; day <= daysInMonth; day += 1) {
          const dateStr = formatLocalDate(new Date(year, month, day));
          estimatedMonthlyRevenue += getScheduledBottlesForDate(sub, dateStr) * unit;
        }
      }
    } else if (sub.status === 'Paused') {
      paused += 1;
    } else {
      cancelled += 1;
    }
  }

  return {
    total: subscriptions.length,
    active,
    paused,
    cancelled,
    dueToday,
    bottlesToday,
    estimatedMonthlyRevenue: Math.round(estimatedMonthlyRevenue),
  };
}

export function filterSubscriptions(
  subscriptions: MilkSubscription[],
  query: string,
  statusFilter: 'All' | SubscriptionStatus,
  frequencyFilter: 'All' | SubscriptionFrequency
): MilkSubscription[] {
  const q = query.trim().toLowerCase();
  return subscriptions.filter((sub) => {
    if (statusFilter !== 'All' && sub.status !== statusFilter) return false;
    if (frequencyFilter !== 'All' && sub.frequency !== frequencyFilter) return false;
    if (!q) return true;
    const haystack = [
      sub.customerName,
      sub.customerEmail,
      sub.phone,
      sub.address,
      sub.productTitle,
      sub.notes ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function validateSubscriptionEdit(input: {
  quantity: number;
  startDate: string;
  frequency?: SubscriptionFrequency;
  customDays?: number[];
  dailyQuantities?: Record<number, number>;
  pausedFrom?: string;
  pausedUntil?: string;
}): string | null {
  if (input.frequency === 'custom_days') {
    const activeCount = WEEKDAY_ORDER.filter((d) => {
      if (input.dailyQuantities) {
        return (Number(input.dailyQuantities[d.day]) || 0) > 0;
      }
      return Array.isArray(input.customDays) && input.customDays.includes(d.day);
    }).length;
    if (activeCount === 0) {
      return 'Please pick at least one delivery day with 1 or more bottles.';
    }
  } else if (
    !Number.isInteger(input.quantity) ||
    input.quantity < 1 ||
    input.quantity > 20
  ) {
    return 'Quantity must be a whole number between 1 and 20.';
  }
  if (!parseLocalDate(input.startDate)) {
    return 'Please select a valid start date.';
  }
  if (input.pausedFrom && !parseLocalDate(input.pausedFrom)) {
    return 'Please select a valid pause start date.';
  }
  if (input.pausedUntil && !parseLocalDate(input.pausedUntil)) {
    return 'Please select a valid resume date.';
  }
  if (input.pausedFrom && input.pausedUntil && input.pausedUntil < input.pausedFrom) {
    return 'Resume date must be on or after the pause start date.';
  }
  return null;
}

export interface CalendarDayBreakdown {
  dateStr: string;
  dayNum: number;
  dayOfWeek: number;
  dayShort: string;
  bottles: number;
  baseCost: number;
  discountedCost: number;
  savings: number;
}

export interface MonthBreakdownRow {
  monthKey: string;
  monthLabel: string;
  daysCount: number;
  deliveries: number;
  bottles: number;
  baseTotal: number;
  discountedTotal: number;
  savings: number;
}

export interface SubscriptionPlanPricing {
  cycle: SubscriptionBillingCycle;
  discountPercent: number;
  baseUnitPrice: number;
  effectiveUnitPrice: number;
  dailyDeliveries: number;
  dailyBottlesAvg: number;
  dailyBasePrice: number;
  dailyDiscountedPrice: number;
  monthlyDeliveries: number;
  monthlyBottles: number;
  monthlyBaseTotal: number;
  monthlyTotal: number;
  monthlySavings: number;
  annualDeliveries: number;
  annualBottles: number;
  annualBaseTotal: number;
  annualTotal: number;
  annualSavings: number;
  selectedTotal: number;
  selectedBaseTotal: number;
  selectedSavings: number;
  selectedDeliveries: number;
  selectedBottles: number;
  selectedDaysInCycle: number;
  effectiveAvgPerDay: number;
  monthlyBreakdown: MonthBreakdownRow[];
}

export function buildMonthlyCalendarDays(
  sub: Pick<
    MilkSubscription,
    'frequency' | 'startDate' | 'quantity' | 'customDays' | 'dailyQuantities'
  >,
  year: number,
  monthIndex: number,
  unitPrice: number,
  billingCycle: SubscriptionBillingCycle
): CalendarDayBreakdown[] {
  const effectiveUnit = getEffectiveUnitPrice(unitPrice, billingCycle);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const rows: CalendarDayBreakdown[] = [];

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, monthIndex, day);
    const dateStr = formatLocalDate(date);
    const bottles = getScheduledBottlesForDate(sub, dateStr);
    const baseCost = roundCurrency(bottles * unitPrice);
    const discountedCost = roundCurrency(bottles * effectiveUnit);
    rows.push({
      dateStr,
      dayNum: day,
      dayOfWeek: date.getDay(),
      dayShort: date.toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 2),
      bottles,
      baseCost,
      discountedCost,
      savings: roundCurrency(baseCost - discountedCost),
    });
  }
  return rows;
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

export function buildAnnualMonthlyBreakdown(
  sub: Pick<
    MilkSubscription,
    'frequency' | 'startDate' | 'quantity' | 'customDays' | 'dailyQuantities'
  >,
  unitPrice: number,
  billingCycle: SubscriptionBillingCycle
): MonthBreakdownRow[] {
  const start = parseLocalDate(sub.startDate) ?? new Date();
  const effectiveUnit = getEffectiveUnitPrice(unitPrice, billingCycle);
  const rows: MonthBreakdownRow[] = [];

  for (let mOffset = 0; mOffset < 12; mOffset += 1) {
    const periodStart = new Date(start.getFullYear(), start.getMonth() + mOffset, 1);
    const year = periodStart.getFullYear();
    const monthIndex = periodStart.getMonth();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    let deliveries = 0;
    let bottles = 0;
    let daysCount = 0;

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dateStr = formatLocalDate(new Date(year, monthIndex, day));
      // For the first month, start counting from the subscription start date
      if (mOffset === 0 && dateStr < sub.startDate) continue;
      daysCount += 1;
      const qty = getScheduledBottlesForDate(sub, dateStr);
      if (qty > 0) {
        deliveries += 1;
        bottles += qty;
      }
    }

    const baseTotal = roundCurrency(bottles * unitPrice);
    const discountedTotal = roundCurrency(bottles * effectiveUnit);
    rows.push({
      monthKey: `${year}-${String(monthIndex + 1).padStart(2, '0')}`,
      monthLabel: periodStart.toLocaleDateString('en-IN', {
        month: 'short',
        year: 'numeric',
      }),
      daysCount,
      deliveries,
      bottles,
      baseTotal,
      discountedTotal,
      savings: roundCurrency(baseTotal - discountedTotal),
    });
  }

  return rows;
}

export function calculateSubscriptionPricing(input: {
  unitPrice: number;
  quantity: number;
  frequency: SubscriptionFrequency;
  billingCycle: SubscriptionBillingCycle;
  startDate: string;
  customDays?: number[];
  dailyQuantities?: Record<number, number>;
}): SubscriptionPlanPricing {
  const start = parseLocalDate(input.startDate) ?? new Date();
  const baseUnitPrice = input.unitPrice;
  const subShape = {
    frequency: input.frequency,
    startDate: formatLocalDate(start),
    quantity: input.quantity,
    customDays: input.customDays,
    dailyQuantities: input.dailyQuantities,
  };

  // Next 30 calendar days for Monthly quote (exact day-by-day sum)
  let monthlyDeliveries = 0;
  let monthlyBottles = 0;
  for (let offset = 0; offset < 30; offset += 1) {
    const qty = getScheduledBottlesForDate(
      subShape,
      formatLocalDate(new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset))
    );
    if (qty > 0) {
      monthlyDeliveries += 1;
      monthlyBottles += qty;
    }
  }

  // Next 365 calendar days for Annual quote (exact day-by-day sum)
  let annualDeliveries = 0;
  let annualBottles = 0;
  for (let offset = 0; offset < 365; offset += 1) {
    const qty = getScheduledBottlesForDate(
      subShape,
      formatLocalDate(new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset))
    );
    if (qty > 0) {
      annualDeliveries += 1;
      annualBottles += qty;
    }
  }

  const dailyUnit = getEffectiveUnitPrice(baseUnitPrice, 'daily');
  const monthlyUnit = getEffectiveUnitPrice(baseUnitPrice, 'monthly');
  const annualUnit = getEffectiveUnitPrice(baseUnitPrice, 'annual');

  const monthlyBaseTotal = roundCurrency(monthlyBottles * baseUnitPrice);
  const monthlyTotal = roundCurrency(monthlyBottles * monthlyUnit);
  const monthlySavings = roundCurrency(monthlyBaseTotal - monthlyTotal);

  const annualBaseTotal = roundCurrency(annualBottles * baseUnitPrice);
  const annualTotal = roundCurrency(annualBottles * annualUnit);
  const annualSavings = roundCurrency(annualBaseTotal - annualTotal);

  const dailyBottlesAvg = monthlyDeliveries > 0 ? roundCurrency(monthlyBottles / monthlyDeliveries) : 0;
  const dailyBasePrice = roundCurrency(dailyBottlesAvg * baseUnitPrice);
  const dailyDiscountedPrice = roundCurrency(dailyBottlesAvg * dailyUnit);

  const cycle = input.billingCycle;
  const discountPercent = getCycleDiscountPercent(cycle);
  const effectiveUnitPrice = getEffectiveUnitPrice(baseUnitPrice, cycle);

  const selectedTotal =
    cycle === 'annual' ? annualTotal : cycle === 'monthly' ? monthlyTotal : dailyDiscountedPrice;
  const selectedBaseTotal =
    cycle === 'annual' ? annualBaseTotal : cycle === 'monthly' ? monthlyBaseTotal : dailyBasePrice;
  const selectedSavings = roundCurrency(selectedBaseTotal - selectedTotal);
  const selectedDeliveries =
    cycle === 'annual' ? annualDeliveries : cycle === 'monthly' ? monthlyDeliveries : monthlyDeliveries > 0 ? 1 : 0;
  const selectedBottles =
    cycle === 'annual' ? annualBottles : cycle === 'monthly' ? monthlyBottles : dailyBottlesAvg;
  const selectedDaysInCycle = cycle === 'annual' ? 365 : cycle === 'monthly' ? 30 : 1;
  const effectiveAvgPerDay = roundCurrency(selectedTotal / selectedDaysInCycle);

  const monthlyBreakdown = buildAnnualMonthlyBreakdown(
    subShape,
    baseUnitPrice,
    cycle
  );

  return {
    cycle,
    discountPercent,
    baseUnitPrice,
    effectiveUnitPrice,
    dailyDeliveries: monthlyDeliveries > 0 ? 1 : 0,
    dailyBottlesAvg,
    dailyBasePrice,
    dailyDiscountedPrice,
    monthlyDeliveries,
    monthlyBottles,
    monthlyBaseTotal,
    monthlyTotal,
    monthlySavings,
    annualDeliveries,
    annualBottles,
    annualBaseTotal,
    annualTotal,
    annualSavings,
    selectedTotal,
    selectedBaseTotal,
    selectedSavings,
    selectedDeliveries,
    selectedBottles,
    selectedDaysInCycle,
    effectiveAvgPerDay,
    monthlyBreakdown,
  };
}
