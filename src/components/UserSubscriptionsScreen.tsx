import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Minus,
  PauseCircle,
  PlayCircle,
  Plus,
  Sparkles,
  FileText,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  createSubscription,
  subscribeUserSubscriptions,
  updateSubscription,
} from '../services/dataService';
import { FARM_PRODUCTS } from '../utils/productCatalog';
import {
  BILLING_PLANS,
  DELIVERY_SLOTS,
  FREQUENCY_OPTIONS,
  WEEKDAY_ORDER,
  buildMonthlyCalendarDays,
  calculateSubscriptionPricing,
  formatDisplayDate,
  formatFrequencyLabel,
  get7DayDeliveryStrip,
  getTodayDateString,
  getUpcomingDeliveries,
  parseLocalDate,
  validateSubscriptionEdit,
} from '../utils/subscriptions';
import type {
  DeliverySlot,
  MilkSubscription,
  SubscriptionBillingCycle,
  SubscriptionFrequency,
} from '../types';
import { BrandLogo } from './BrandLogo';
import { InvoiceModal } from './InvoiceModal';
import { buildSubscriptionInvoice } from '../utils/invoice';

const MILK_PRODUCTS = FARM_PRODUCTS.filter((p) => p.category === 'Milk');

const DEFAULT_DAILY_QUANTITIES: Record<number, number> = {
  1: 1, // Mon
  2: 1, // Tue
  3: 1, // Wed
  4: 1, // Thu
  5: 1, // Fri
  6: 2, // Sat
  0: 2, // Sun
};

export const UserSubscriptionsScreen: React.FC = () => {
  const { user, locationAddress, showToast } = useApp();
  const todayStr = getTodayDateString();

  const [mySubscriptions, setMySubscriptions] = useState<MilkSubscription[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>(
    MILK_PRODUCTS[0]?.id ?? 'cow-milk'
  );
  const [billingCycle, setBillingCycle] =
    useState<SubscriptionBillingCycle>('monthly');
  const [frequency, setFrequency] = useState<SubscriptionFrequency>('daily');
  const [quantity, setQuantity] = useState<number>(1);
  const [dailyQuantities, setDailyQuantities] = useState<Record<number, number>>(
    DEFAULT_DAILY_QUANTITIES
  );
  const [startDate, setStartDate] = useState<string>(todayStr);
  const [deliverySlot, setDeliverySlot] = useState<DeliverySlot>(
    DELIVERY_SLOTS[0]
  );
  const [notes, setNotes] = useState('');
  const [breakdownView, setBreakdownView] = useState<'calendar' | 'annual'>(
    'calendar'
  );
  const [calendarMonthOffset, setCalendarMonthOffset] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [invoiceSub, setInvoiceSub] = useState<MilkSubscription | null>(null);

  useEffect(() => {
    const unsub = subscribeUserSubscriptions(user?.email, setMySubscriptions);
    return () => unsub();
  }, [user?.email]);

  const selectedProduct = useMemo(
    () =>
      MILK_PRODUCTS.find((p) => p.id === selectedProductId) ?? MILK_PRODUCTS[0],
    [selectedProductId]
  );

  const pricing = useMemo(
    () =>
      calculateSubscriptionPricing({
        unitPrice: selectedProduct.priceValue,
        quantity,
        frequency,
        billingCycle,
        startDate,
        dailyQuantities: frequency === 'custom_days' ? dailyQuantities : undefined,
      }),
    [selectedProduct.priceValue, quantity, frequency, billingCycle, startDate, dailyQuantities]
  );

  const startDateObj = parseLocalDate(startDate) ?? new Date();
  const calendarDate = new Date(
    startDateObj.getFullYear(),
    startDateObj.getMonth() + calendarMonthOffset,
    1
  );
  const calendarYear = calendarDate.getFullYear();
  const calendarMonthIndex = calendarDate.getMonth();
  const calendarMonthLabel = calendarDate.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const calendarDays = useMemo(
    () =>
      buildMonthlyCalendarDays(
        {
          frequency,
          startDate,
          quantity,
          dailyQuantities: frequency === 'custom_days' ? dailyQuantities : undefined,
        },
        calendarYear,
        calendarMonthIndex,
        selectedProduct.priceValue,
        billingCycle
      ),
    [
      frequency,
      startDate,
      quantity,
      dailyQuantities,
      calendarYear,
      calendarMonthIndex,
      selectedProduct.priceValue,
      billingCycle,
    ]
  );

  // Leading empty cells for Mon→Sun calendar grid alignment
  const leadingEmptyCells = useMemo(() => {
    const firstDayOfWeek = new Date(calendarYear, calendarMonthIndex, 1).getDay();
    return (firstDayOfWeek + 6) % 7; // Mon=0..Sun=6
  }, [calendarYear, calendarMonthIndex]);

  const monthTotals = useMemo(() => {
    let deliveries = 0;
    let bottles = 0;
    let cost = 0;
    let savings = 0;
    for (const day of calendarDays) {
      if (day.bottles > 0) deliveries += 1;
      bottles += day.bottles;
      cost += day.discountedCost;
      savings += day.savings;
    }
    return {
      deliveries,
      bottles,
      cost: Math.round(cost * 100) / 100,
      savings: Math.round(savings * 100) / 100,
    };
  }, [calendarDays]);

  const handleAdjustWeekdayQty = (day: number, delta: number) => {
    setDailyQuantities((prev) => {
      const nextVal = Math.max(0, Math.min(10, (prev[day] ?? 0) + delta));
      return { ...prev, [day]: nextVal };
    });
    setFormError(null);
  };

  const handleSubscribe = async () => {
    const validationError = validateSubscriptionEdit({
      quantity,
      startDate,
      frequency,
      dailyQuantities: frequency === 'custom_days' ? dailyQuantities : undefined,
    });
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const activeCustomDays =
        frequency === 'custom_days'
          ? WEEKDAY_ORDER.filter((d) => (dailyQuantities[d.day] ?? 0) > 0).map(
              (d) => d.day
            )
          : undefined;

      await createSubscription({
        customerName: user?.name || 'Farm Customer',
        customerEmail: user?.email || 'guest@jaanu.farm',
        phone: user?.phone || '+91 90000 00000',
        address:
          locationAddress && locationAddress !== 'Detecting location...'
            ? locationAddress
            : 'Plot - 1, Road No - 1, Vaishnavi Nagar, Suraram, Hyderabad',
        productId: selectedProduct.id,
        productTitle: selectedProduct.title,
        unitPrice: selectedProduct.priceValue,
        quantity: frequency === 'custom_days' ? 1 : quantity,
        frequency,
        billingCycle,
        customDays: activeCustomDays,
        dailyQuantities:
          frequency === 'custom_days' ? { ...dailyQuantities } : undefined,
        discountPercent: pricing.discountPercent,
        effectiveUnitPrice: pricing.effectiveUnitPrice,
        planTotal: pricing.selectedTotal,
        startDate,
        deliverySlot,
        status: 'Active',
        notes: notes.trim() || undefined,
      });

      const cycleLabel =
        billingCycle === 'annual'
          ? 'Annual'
          : billingCycle === 'monthly'
            ? 'Monthly'
            : 'Daily';
      showToast(
        `${cycleLabel} ${selectedProduct.title} subscription started`,
        'success'
      );
      setNotes('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePause = async (sub: MilkSubscription) => {
    if (sub.status === 'Active') {
      await updateSubscription(sub.id, {
        status: 'Paused',
        pausedFrom: todayStr,
      });
      showToast(`Paused ${sub.productTitle} subscription`, 'success');
    } else if (sub.status === 'Paused') {
      await updateSubscription(sub.id, {
        status: 'Active',
        pausedFrom: undefined,
        pausedUntil: undefined,
      });
      showToast(`Resumed ${sub.productTitle} subscription`, 'success');
    }
  };

  const cycleLabel =
    billingCycle === 'annual'
      ? 'Annual'
      : billingCycle === 'monthly'
        ? 'Monthly'
        : 'Daily';

  return (
    <div className="min-h-full bg-[#FAF6EC] pb-28">
      <header className="bg-white border-b border-[#E3D7BC] h-14 flex items-center justify-center gap-2 sticky top-0 md:top-16 z-20">
        <BrandLogo size="xs" />
        <h1 className="font-display text-xl font-semibold text-[#13361C]">
          Milk Subscription Plans
        </h1>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-5 sm:py-7 space-y-6">
        {/* Hero strip */}
        <section className="rounded-2xl bg-gradient-to-br from-[#13361C] to-[#0E2915] text-[#FBF6E9] p-5 sm:p-6 border border-[#B68B38]/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E6D4A3]">
              <Sparkles className="w-3.5 h-3.5" />
              Fresh Farm Doorstep Delivery
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-1 leading-tight">
              Daily, Monthly &amp; Annual Milk Plans
            </h2>
            <p className="text-xs sm:text-sm text-[#DCE5D8] mt-1.5 max-w-xl">
              Compare per-day pricing, customize every day of the week, and save
              8% on monthly or 15% on annual plans.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2.5 shrink-0 text-center">
            <div className="rounded-xl bg-white/10 px-3 py-2">
              <p className="text-sm font-bold text-[#E6D4A3] tabular-nums">0%</p>
              <p className="text-[10px] text-[#DCE5D8]">Daily</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2">
              <p className="text-sm font-bold text-[#E6D4A3] tabular-nums">8%</p>
              <p className="text-[10px] text-[#DCE5D8]">Monthly</p>
            </div>
            <div className="rounded-xl bg-[#B68B38]/30 border border-[#E6D4A3]/40 px-3 py-2">
              <p className="text-sm font-bold text-[#FBF6E9] tabular-nums">15%</p>
              <p className="text-[10px] text-[#E6D4A3]">Annual</p>
            </div>
          </div>
        </section>

        {/* User's Existing Active / Paused Subscriptions */}
        {mySubscriptions.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-[#13361C]">
              My Active Plans ({mySubscriptions.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {mySubscriptions.map((sub) => {
                const strip = get7DayDeliveryStrip(sub, todayStr);
                const nextDate = getUpcomingDeliveries(sub, todayStr, 1)[0];
                const cycleText =
                  sub.billingCycle === 'annual'
                    ? 'Annual · 15% off'
                    : sub.billingCycle === 'monthly'
                      ? 'Monthly · 8% off'
                      : 'Daily';
                return (
                  <article
                    key={sub.id}
                    className="bg-white rounded-2xl border border-[#E3D7BC] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[#13361C]">
                          {sub.productTitle}{' '}
                          {sub.frequency === 'custom_days'
                            ? ''
                            : `× ${sub.quantity}`}
                        </h3>
                        <p className="text-[11px] font-semibold text-[#4F3017] mt-0.5">
                          {cycleText} ·{' '}
                          {formatFrequencyLabel(
                            sub.frequency,
                            sub.startDate,
                            sub.customDays,
                            sub.dailyQuantities
                          )}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${
                          sub.status === 'Active'
                            ? 'text-[#13361C] bg-[#ECF4EE] border-[#5E8439]/40'
                            : sub.status === 'Paused'
                              ? 'text-[#8C6416] bg-[#FDF6E3] border-[#B68B38]/40'
                              : 'text-red-700 bg-red-50 border-red-200'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-[#665B4B]">
                      <span className="flex items-center gap-1 truncate">
                        <Clock className="w-3.5 h-3.5 text-[#5E8439] shrink-0" />
                        {sub.deliverySlot}
                      </span>
                      <span className="font-bold text-[#4F3017] tabular-nums shrink-0">
                        {sub.planTotal
                          ? `₹${Math.round(sub.planTotal).toLocaleString('en-IN')} / ${
                              sub.billingCycle === 'annual'
                                ? 'yr'
                                : sub.billingCycle === 'monthly'
                                  ? 'mo'
                                  : 'day'
                            }`
                          : `₹${sub.unitPrice}/btl`}
                      </span>
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {strip.map((day) => (
                        <div
                          key={day.dateStr}
                          className={`rounded-md py-1 text-center border text-[10px] ${
                            day.delivers
                              ? 'bg-[#13361C] text-[#FBF6E9] border-[#13361C]'
                              : day.paused
                                ? 'bg-[#FDF6E3] text-[#8C6416] border-[#B68B38]/40'
                                : 'bg-[#FAF6EC] text-[#8E816C] border-[#EFE7D6]'
                          }`}
                        >
                          <div>{day.dayShort}</div>
                          <div className="font-bold tabular-nums">{day.dayNum}</div>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-[#665B4B] tabular-nums">
                        {sub.status === 'Active' && nextDate
                          ? `Next: ${formatDisplayDate(nextDate)}`
                          : sub.status === 'Paused'
                            ? 'Deliveries paused'
                            : 'Cancelled'}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setInvoiceSub(sub)}
                          aria-label={`View bill for ${sub.productTitle} subscription`}
                          className="px-3 py-1.5 rounded-xl border border-[#B68B38]/60 bg-[#FAF6EC] text-xs font-semibold text-[#13361C] hover:bg-[#F1E8D2] inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#B68B38]" />
                          <span>Bill</span>
                        </button>
                        {sub.status !== 'Cancelled' && (
                          <button
                            type="button"
                            onClick={() => void handleTogglePause(sub)}
                            className="px-3 py-1.5 rounded-xl border border-[#D9C79B] text-xs font-semibold text-[#13361C] hover:bg-[#F4EDE0] inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            {sub.status === 'Active' ? (
                              <>
                                <PauseCircle className="w-3.5 h-3.5 text-[#B68B38]" />
                                <span>Pause</span>
                              </>
                            ) : (
                              <>
                                <PlayCircle className="w-3.5 h-3.5 text-[#5E8439]" />
                                <span>Resume</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Step 1: Choose Milk */}
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-[#13361C]">
            1. Choose Your Fresh Milk
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {MILK_PRODUCTS.map((product) => {
              const selected = product.id === selectedProductId;
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => setSelectedProductId(product.id)}
                  className={`text-left rounded-2xl p-3 border transition-colors flex items-center gap-3.5 ${
                    selected
                      ? 'bg-[#13361C] text-[#FBF6E9] border-[#13361C] ring-2 ring-[#B68B38]/50'
                      : 'bg-white text-[#13361C] border-[#E3D7BC] hover:bg-[#F4EDE0]/60'
                  }`}
                >
                  <img
                    src={product.image}
                    alt={product.title}
                    className="w-16 h-16 rounded-xl object-cover shrink-0 bg-[#FAF6EC]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold leading-tight truncate">
                      {product.title}
                    </p>
                    <p
                      className={`text-[11px] mt-0.5 truncate ${
                        selected ? 'text-[#DCE5D8]' : 'text-[#665B4B]'
                      }`}
                    >
                      500ml bottle
                    </p>
                    <p
                      className={`text-base font-bold tabular-nums mt-1 ${
                        selected ? 'text-[#E6D4A3]' : 'text-[#4F3017]'
                      }`}
                    >
                      {product.price}
                      <span className="text-[11px] font-medium opacity-80">
                        {' '}
                        / bottle
                      </span>
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 2: Schedule (Daily / Alt / Weekdays / Weekends / Day-by-Day) */}
        <section className="bg-white rounded-2xl border border-[#E3D7BC] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold text-[#13361C]">
              2. Pick Delivery Schedule
            </h2>
            <span className="text-xs font-semibold text-[#5E8439]">
              {pricing.monthlyDeliveries} deliveries / 30 days
            </span>
          </div>

          <div
            className="flex flex-wrap gap-2"
            role="radiogroup"
            aria-label="Delivery schedule frequency"
          >
            {FREQUENCY_OPTIONS.map((opt) => {
              const selected = frequency === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setFrequency(opt.value);
                    setFormError(null);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-[#13361C] text-[#FBF6E9] border-[#13361C]'
                      : 'bg-[#FAF6EC] text-[#4F3017] border-[#E3D7BC] hover:bg-[#F4EDE0]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {frequency === 'custom_days' ? (
            <div className="space-y-2.5">
              <p className="text-xs text-[#665B4B]">
                Set exact bottles for each day of the week (0 skips that day):
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                {WEEKDAY_ORDER.map((item) => {
                  const qty = dailyQuantities[item.day] ?? 0;
                  const dayCost = Math.round(qty * pricing.effectiveUnitPrice * 100) / 100;
                  return (
                    <div
                      key={item.day}
                      className={`rounded-xl border p-2.5 text-center transition-colors ${
                        qty > 0
                          ? 'bg-[#ECF4EE]/70 border-[#5E8439]/50'
                          : 'bg-[#FAF6EC] border-[#EFE7D6]'
                      }`}
                    >
                      <p className="text-xs font-bold text-[#13361C]">
                        {item.short}
                      </p>
                      <div className="mt-2 flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleAdjustWeekdayQty(item.day, -1)}
                          aria-label={`Decrease ${item.label} bottles`}
                          className="w-6 h-6 rounded-lg bg-white border border-[#D9C79B] flex items-center justify-center text-[#13361C] hover:bg-[#F4EDE0]"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-5 text-sm font-bold text-[#13361C] tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAdjustWeekdayQty(item.day, 1)}
                          aria-label={`Increase ${item.label} bottles`}
                          className="w-6 h-6 rounded-lg bg-[#13361C] text-[#FBF6E9] flex items-center justify-center hover:bg-[#0E2915]"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <p className="mt-1.5 text-[10px] font-semibold text-[#4F3017] tabular-nums">
                        {qty > 0 ? `₹${dayCost}` : 'Skip'}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-5 pt-1">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#4F3017] mb-1.5">
                  Bottles / Delivery
                </p>
                <div className="inline-flex items-center gap-2 bg-[#FAF6EC] border border-[#D9C79B] rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease bottles per delivery"
                    className="w-8 h-8 rounded-lg bg-white border border-[#E3D7BC] flex items-center justify-center text-[#13361C] hover:bg-[#F4EDE0]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-8 text-center text-base font-bold text-[#13361C] tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                    aria-label="Increase bottles per delivery"
                    className="w-8 h-8 rounded-lg bg-[#13361C] text-[#FBF6E9] flex items-center justify-center hover:bg-[#0E2915]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[#EFE7D6]">
            <div>
              <label
                htmlFor="plan-start-date"
                className="block text-xs font-bold uppercase tracking-wider text-[#4F3017] mb-1"
              >
                {frequency === 'alternate_days'
                  ? 'Alternate Day Start (Anchor)'
                  : 'Start Date'}
              </label>
              <input
                id="plan-start-date"
                type="date"
                min={todayStr}
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setCalendarMonthOffset(0);
                }}
                className="w-full rounded-xl bg-[#FAF6EC] border border-[#D9C79B] px-3 py-2 text-sm font-semibold text-[#13361C] focus:outline-none focus:ring-2 focus:ring-[#13361C]/25"
              />
            </div>

            <div>
              <label
                htmlFor="plan-delivery-slot"
                className="block text-xs font-bold uppercase tracking-wider text-[#4F3017] mb-1"
              >
                Delivery Slot
              </label>
              <select
                id="plan-delivery-slot"
                value={deliverySlot}
                onChange={(e) => setDeliverySlot(e.target.value as DeliverySlot)}
                className="w-full rounded-xl bg-[#FAF6EC] border border-[#D9C79B] px-3 py-2 text-sm font-semibold text-[#13361C] focus:outline-none focus:ring-2 focus:ring-[#13361C]/25"
              >
                {DELIVERY_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Step 3: Compare Daily, Monthly & Annual Subscription Prices */}
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-[#13361C]">
            3. Compare Daily, Monthly &amp; Annual Pricing
          </h2>
          <div
            className="grid grid-cols-1 md:grid-cols-3 gap-4"
            role="radiogroup"
            aria-label="Billing cycle"
          >
            {BILLING_PLANS.map((plan) => {
              const selected = billingCycle === plan.cycle;
              const cycleTotal =
                plan.cycle === 'annual'
                  ? pricing.annualTotal
                  : plan.cycle === 'monthly'
                    ? pricing.monthlyTotal
                    : pricing.dailyDiscountedPrice;
              const cycleBase =
                plan.cycle === 'annual'
                  ? pricing.annualBaseTotal
                  : plan.cycle === 'monthly'
                    ? pricing.monthlyBaseTotal
                    : pricing.dailyBasePrice;
              const cycleSavings =
                plan.cycle === 'annual'
                  ? pricing.annualSavings
                  : plan.cycle === 'monthly'
                    ? pricing.monthlySavings
                    : 0;
              const avgPerDay =
                plan.cycle === 'annual'
                  ? pricing.annualTotal / 365
                  : plan.cycle === 'monthly'
                    ? pricing.monthlyTotal / 30
                    : pricing.dailyDiscountedPrice;
              const cycleUnit =
                plan.cycle === 'annual'
                  ? '/ year'
                  : plan.cycle === 'monthly'
                    ? '/ 30 days'
                    : '/ delivery';

              return (
                <button
                  key={plan.cycle}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setBillingCycle(plan.cycle);
                    if (plan.cycle === 'annual') {
                      setBreakdownView('annual');
                    } else {
                      setBreakdownView('calendar');
                    }
                  }}
                  className={`text-left rounded-2xl p-5 border transition-colors flex flex-col gap-2.5 ${
                    selected
                      ? 'bg-[#13361C] text-[#FBF6E9] border-[#13361C] ring-2 ring-[#B68B38]'
                      : 'bg-white text-[#13361C] border-[#E3D7BC] hover:bg-[#F4EDE0]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-lg font-semibold">
                      {plan.label}
                    </span>
                    {plan.badge && (
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          selected ? 'text-[#E6D4A3]' : 'text-[#5E8439]'
                        }`}
                      >
                        {plan.badge}
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-3xl font-bold tabular-nums">
                      ₹{Math.round(cycleTotal).toLocaleString('en-IN')}
                    </span>
                    <span
                      className={`text-xs ${
                        selected ? 'text-[#DCE5D8]' : 'text-[#665B4B]'
                      }`}
                    >
                      {cycleUnit}
                    </span>
                  </div>

                  {cycleSavings > 0 ? (
                    <p
                      className={`text-xs font-semibold tabular-nums ${
                        selected ? 'text-[#E6D4A3]' : 'text-[#5E8439]'
                      }`}
                    >
                      <span className="line-through opacity-75 mr-1.5">
                        ₹{Math.round(cycleBase).toLocaleString('en-IN')}
                      </span>
                      Save ₹{Math.round(cycleSavings).toLocaleString('en-IN')} (
                      {plan.discountPercent}% off)
                    </p>
                  ) : (
                    <p
                      className={`text-xs ${
                        selected ? 'text-[#DCE5D8]' : 'text-[#665B4B]'
                      }`}
                    >
                      Standard rate · flexible daily pay
                    </p>
                  )}

                  <div
                    className={`mt-1 pt-2.5 border-t text-xs tabular-nums flex items-center justify-between ${
                      selected
                        ? 'border-white/15 text-[#DCE5D8]'
                        : 'border-[#EFE7D6] text-[#665B4B]'
                    }`}
                  >
                    <span>
                      ₹{avgPerDay.toFixed(0)} / day avg
                    </span>
                    <span>
                      {plan.cycle === 'annual'
                        ? `${pricing.annualBottles} bottles`
                        : plan.cycle === 'monthly'
                          ? `${pricing.monthlyBottles} bottles`
                          : `${pricing.dailyBottlesAvg} btl avg`}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Step 4: Day-by-Day Calendar & 12-Month Annual Breakdown */}
        <section className="bg-white rounded-2xl border border-[#E3D7BC] overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 bg-[#F4EDE0]/60 border-b border-[#EFE7D6] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#5E8439]" />
              <h2 className="font-display text-lg font-semibold text-[#13361C]">
                Day-by-Day Schedule &amp; Price Breakdown
              </h2>
            </div>

            <div className="inline-flex bg-white p-1 rounded-xl border border-[#E3D7BC] gap-1">
              <button
                type="button"
                onClick={() => setBreakdownView('calendar')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  breakdownView === 'calendar'
                    ? 'bg-[#13361C] text-[#FBF6E9]'
                    : 'text-[#4F3017] hover:bg-[#FAF6EC]'
                }`}
              >
                Monthly Day-by-Day
              </button>
              <button
                type="button"
                onClick={() => setBreakdownView('annual')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  breakdownView === 'annual'
                    ? 'bg-[#13361C] text-[#FBF6E9]'
                    : 'text-[#4F3017] hover:bg-[#FAF6EC]'
                }`}
              >
                Annual 12-Month
              </button>
            </div>
          </div>

          {breakdownView === 'calendar' ? (
            <div className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCalendarMonthOffset((o) => Math.max(0, o - 1))}
                    disabled={calendarMonthOffset === 0}
                    aria-label="Previous month"
                    className="p-1.5 rounded-lg border border-[#D9C79B] text-[#13361C] hover:bg-[#F4EDE0] disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-sm font-bold text-[#13361C] min-w-[140px] text-center">
                    {calendarMonthLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCalendarMonthOffset((o) => Math.min(11, o + 1))}
                    disabled={calendarMonthOffset === 11}
                    aria-label="Next month"
                    className="p-1.5 rounded-lg border border-[#D9C79B] text-[#13361C] hover:bg-[#F4EDE0] disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[#665B4B] tabular-nums">
                  <span>
                    Deliveries:{' '}
                    <strong className="text-[#13361C]">
                      {monthTotals.deliveries}
                    </strong>
                  </span>
                  <span>
                    Bottles:{' '}
                    <strong className="text-[#13361C]">
                      {monthTotals.bottles}
                    </strong>
                  </span>
                  <span>
                    Month Total:{' '}
                    <strong className="text-[#4F3017]">
                      ₹{monthTotals.cost.toLocaleString('en-IN')}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center">
                {WEEKDAY_ORDER.map((wd) => (
                  <div
                    key={wd.day}
                    className="text-[10px] sm:text-xs font-bold uppercase text-[#665B4B] py-1"
                  >
                    {wd.short}
                  </div>
                ))}

                {Array.from({ length: leadingEmptyCells }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="h-12 sm:h-14" />
                ))}

                {calendarDays.map((day) => {
                  const active = day.bottles > 0;
                  return (
                    <div
                      key={day.dateStr}
                      className={`rounded-lg border p-1 sm:p-1.5 min-h-[48px] sm:min-h-[56px] flex flex-col items-center justify-center ${
                        active
                          ? 'bg-[#ECF4EE] border-[#5E8439]/40 text-[#13361C]'
                          : 'bg-[#FAF6EC]/70 border-[#EFE7D6] text-[#9A8E7A]'
                      }`}
                    >
                      <span className="text-[11px] font-bold tabular-nums leading-none">
                        {day.dayNum}
                      </span>
                      {active ? (
                        <>
                          <span className="text-[9px] sm:text-[10px] font-semibold text-[#5E8439] mt-0.5 tabular-nums leading-none">
                            {day.bottles} btl
                          </span>
                          <span className="text-[9px] sm:text-[10px] font-bold text-[#4F3017] mt-0.5 tabular-nums leading-none">
                            ₹{day.discountedCost.toFixed(0)}
                          </span>
                        </>
                      ) : (
                        <span className="text-[9px] mt-1 leading-none">—</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#EFE7D6] text-[11px] text-[#665B4B] bg-[#FAF6EC]/60">
                    <th className="py-2.5 px-4 font-semibold whitespace-nowrap">
                      Month
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                      Days
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                      Bottles
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                      Regular
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                      Plan Price
                    </th>
                    <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">
                      Savings
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE7D6] tabular-nums">
                  {pricing.monthlyBreakdown.map((row) => (
                    <tr key={row.monthKey} className="hover:bg-[#FAF6EC]/60">
                      <td className="py-2.5 px-4 font-bold text-[#13361C] whitespace-nowrap">
                        {row.monthLabel}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#665B4B]">
                        {row.deliveries}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#13361C] font-semibold">
                        {row.bottles}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#665B4B] line-through">
                        ₹{row.baseTotal.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-[#4F3017]">
                        ₹{row.discountedTotal.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-4 text-right font-semibold text-[#5E8439]">
                        ₹{row.savings.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Summary & CTA */}
        <section className="bg-white rounded-2xl border border-[#D9C79B] p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#5E8439] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Your {cycleLabel} Plan Summary
              </p>
              <h3 className="font-display text-xl font-semibold text-[#13361C]">
                {selectedProduct.title} ·{' '}
                {formatFrequencyLabel(
                  frequency,
                  startDate,
                  undefined,
                  frequency === 'custom_days' ? dailyQuantities : undefined
                )}
              </h3>
              <p className="text-xs text-[#665B4B]">
                Starts {formatDisplayDate(startDate)} · {deliverySlot}
              </p>
            </div>

            <div className="text-left sm:text-right tabular-nums">
              <p className="text-3xl font-bold text-[#13361C]">
                ₹{Math.round(pricing.selectedTotal).toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-[#665B4B]">
                ₹{pricing.effectiveAvgPerDay.toFixed(0)}/day avg ·{' '}
                {pricing.selectedDeliveries}{' '}
                {pricing.selectedDeliveries === 1 ? 'delivery' : 'deliveries'}
              </p>
              {pricing.selectedSavings > 0 && (
                <p className="text-xs font-bold text-[#5E8439] mt-0.5">
                  Total Savings: ₹
                  {Math.round(pricing.selectedSavings).toLocaleString('en-IN')}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="plan-notes"
              className="block text-xs font-bold uppercase tracking-wider text-[#4F3017] mb-1"
            >
              Delivery Instructions (optional)
            </label>
            <input
              id="plan-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Ring bell once, keep inside insulated bag"
              className="w-full rounded-xl bg-[#FAF6EC] border border-[#E3D7BC] px-3.5 py-2 text-sm text-[#13361C] focus:outline-none focus:ring-2 focus:ring-[#13361C]/25"
            />
          </div>

          {formError && (
            <p className="text-xs font-semibold text-red-700" role="alert">
              {formError}
            </p>
          )}

          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSubscribe()}
            className="w-full py-3 rounded-xl bg-[#13361C] text-[#FBF6E9] text-sm font-bold hover:bg-[#0E2915] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4 text-[#E6D4A3]" />
            <span>
              {submitting
                ? 'Starting Subscription...'
                : `Start ${cycleLabel} Subscription · ₹${Math.round(
                    pricing.selectedTotal
                  ).toLocaleString('en-IN')}`}
            </span>
          </button>
        </section>
      </div>

      {invoiceSub && (
        <InvoiceModal
          invoice={buildSubscriptionInvoice(invoiceSub)}
          onClose={() => setInvoiceSub(null)}
          onDownloaded={(filename) => showToast(`Saved ${filename}`, 'success')}
        />
      )}
    </div>
  );
};
