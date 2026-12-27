import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  PauseCircle,
  PlayCircle,
  Pencil,
  ArrowLeftRight,
  Clock,
  MapPin,
  Phone,
  Calendar,
  X,
  Milk,
  FileText,
} from 'lucide-react';
import { FARM_PRODUCTS } from '../utils/productCatalog';
import {
  DELIVERY_SLOTS,
  FREQUENCY_OPTIONS,
  addDaysToDateString,
  filterSubscriptions,
  formatDisplayDate,
  formatFrequencyLabel,
  get7DayDeliveryStrip,
  getTodayDateString,
  getUpcomingDeliveries,
  shiftAlternateStartDate,
  summarizeSubscriptions,
  validateSubscriptionEdit,
} from '../utils/subscriptions';
import type {
  DeliverySlot,
  MilkSubscription,
  SubscriptionFrequency,
  SubscriptionStatus,
} from '../types';
import { buildSubscriptionInvoice } from '../utils/invoice';
import { InvoiceModal } from './InvoiceModal';

interface SubscriptionsTabProps {
  subscriptions: MilkSubscription[];
  onUpdateSubscription: (
    id: string,
    patch: Partial<Omit<MilkSubscription, 'id'>>
  ) => Promise<void>;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

const MILK_PRODUCTS = FARM_PRODUCTS.filter((p) => p.category === 'Milk');

function getStatusBadgeClass(status: SubscriptionStatus): string {
  switch (status) {
    case 'Active':
      return 'text-[#13361C] bg-[#ECF4EE] border-[#5E8439]/40';
    case 'Paused':
      return 'text-[#8C6416] bg-[#FDF6E3] border-[#B68B38]/40';
    case 'Cancelled':
      return 'text-red-700 bg-red-50 border-red-200';
  }
}

export const SubscriptionsTab: React.FC<SubscriptionsTabProps> = ({
  subscriptions,
  onUpdateSubscription,
  onNotify,
}) => {
  const todayStr = getTodayDateString();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | SubscriptionStatus>('All');
  const [frequencyFilter, setFrequencyFilter] = useState<'All' | SubscriptionFrequency>('All');
  const [editingSub, setEditingSub] = useState<MilkSubscription | null>(null);
  const [pausingSub, setPausingSub] = useState<MilkSubscription | null>(null);
  const [invoiceSub, setInvoiceSub] = useState<MilkSubscription | null>(null);

  const summary = useMemo(
    () => summarizeSubscriptions(subscriptions, todayStr),
    [subscriptions, todayStr]
  );

  const filtered = useMemo(
    () => filterSubscriptions(subscriptions, query, statusFilter, frequencyFilter),
    [subscriptions, query, statusFilter, frequencyFilter]
  );

  const handleResume = async (sub: MilkSubscription) => {
    await onUpdateSubscription(sub.id, {
      status: 'Active',
      pausedFrom: undefined,
      pausedUntil: undefined,
    });
    onNotify(`Resumed ${sub.customerName}'s subscription`, 'success');
  };

  const handleFlipAlternateDay = async (sub: MilkSubscription) => {
    const newStart = shiftAlternateStartDate(sub.startDate);
    const updated: MilkSubscription = { ...sub, startDate: newStart };
    const nextDate = getUpcomingDeliveries(updated, todayStr, 1)[0];
    await onUpdateSubscription(sub.id, { startDate: newStart });
    onNotify(
      `Shifted ${sub.customerName}'s alternate schedule${
        nextDate ? ` · next delivery ${formatDisplayDate(nextDate)}` : ''
      }`,
      'success'
    );
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-[#E3D7BC] p-3.5">
          <p className="text-[11px] font-semibold text-[#665B4B]">Active Plans</p>
          <p className="text-2xl font-bold text-[#13361C] tabular-nums mt-0.5">
            {summary.active}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E3D7BC] p-3.5">
          <p className="text-[11px] font-semibold text-[#665B4B]">Paused</p>
          <p className="text-2xl font-bold text-[#B68B38] tabular-nums mt-0.5">
            {summary.paused}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E3D7BC] p-3.5">
          <p className="text-[11px] font-semibold text-[#665B4B]">Due Today</p>
          <p className="text-2xl font-bold text-[#5E8439] tabular-nums mt-0.5">
            {summary.dueToday}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E3D7BC] p-3.5">
          <p className="text-[11px] font-semibold text-[#665B4B]">Bottles Today</p>
          <p className="text-2xl font-bold text-[#4F3017] tabular-nums mt-0.5">
            {summary.bottlesToday}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E3D7BC] p-3.5 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative md:col-span-1">
          <label htmlFor="sub-search" className="sr-only">
            Search subscriptions
          </label>
          <Search className="w-4 h-4 text-[#665B4B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="sub-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search customer, address, milk..."
            className="w-full rounded-xl bg-[#FAF6EC] border border-[#E3D7BC] pl-9 pr-3 py-2 text-xs font-medium text-[#13361C] placeholder:text-[#8E816C] focus:outline-none focus:ring-2 focus:ring-[#13361C]/25"
          />
        </div>

        <div>
          <label htmlFor="sub-status-filter" className="sr-only">
            Filter by status
          </label>
          <select
            id="sub-status-filter"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'All' | SubscriptionStatus)
            }
            className="w-full rounded-xl bg-[#FAF6EC] border border-[#E3D7BC] px-3 py-2 text-xs font-semibold text-[#13361C] focus:outline-none focus:ring-2 focus:ring-[#13361C]/25"
          >
            <option value="All">All Statuses ({summary.total})</option>
            <option value="Active">Active ({summary.active})</option>
            <option value="Paused">Paused ({summary.paused})</option>
            <option value="Cancelled">Cancelled ({summary.cancelled})</option>
          </select>
        </div>

        <div>
          <label htmlFor="sub-frequency-filter" className="sr-only">
            Filter by schedule
          </label>
          <select
            id="sub-frequency-filter"
            value={frequencyFilter}
            onChange={(e) =>
              setFrequencyFilter(e.target.value as 'All' | SubscriptionFrequency)
            }
            className="w-full rounded-xl bg-[#FAF6EC] border border-[#E3D7BC] px-3 py-2 text-xs font-semibold text-[#13361C] focus:outline-none focus:ring-2 focus:ring-[#13361C]/25"
          >
            <option value="All">All Schedules</option>
            {FREQUENCY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E3D7BC] py-12 px-4 text-center">
          <Milk className="w-8 h-8 text-[#B68B38] mx-auto mb-2 opacity-80" />
          <p className="text-sm font-semibold text-[#13361C]">
            No matching milk subscriptions
          </p>
          <p className="text-xs text-[#665B4B] mt-1">
            Try clearing the search term or selecting a different schedule filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((sub) => {
            const strip = get7DayDeliveryStrip(sub, todayStr);
            const nextDelivery = getUpcomingDeliveries(sub, todayStr, 1)[0];
            const perDeliveryTotal = sub.unitPrice * sub.quantity;

            return (
              <article
                key={sub.id}
                className="bg-white rounded-2xl border border-[#E3D7BC] p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#13361C] truncate">
                      {sub.customerName}
                    </h3>
                    <p className="text-[11px] text-[#665B4B] flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3 text-[#5E8439] shrink-0" />
                      <span className="truncate">{sub.deliverySlot}</span>
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${getStatusBadgeClass(
                      sub.status
                    )}`}
                  >
                    {sub.status}
                  </span>
                </div>

                <div className="rounded-xl bg-[#FAF6EC] border border-[#EFE7D6] px-3 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#13361C] truncate">
                      {sub.productTitle}
                      {sub.frequency === 'custom_days'
                        ? ''
                        : ` × ${sub.quantity} ${
                            sub.quantity === 1 ? 'bottle' : 'bottles'
                          }`}
                    </p>
                    <p className="text-[11px] text-[#4F3017] font-semibold mt-0.5">
                      {formatFrequencyLabel(
                        sub.frequency,
                        sub.startDate,
                        sub.customDays,
                        sub.dailyQuantities
                      )}
                    </p>
                    {sub.billingCycle && (
                      <p className="text-[10px] font-bold text-[#5E8439] mt-0.5 uppercase tracking-wide">
                        {sub.billingCycle === 'annual'
                          ? 'Annual Plan · 15% off'
                          : sub.billingCycle === 'monthly'
                            ? 'Monthly Plan · 8% off'
                            : 'Daily Plan'}
                      </p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-[#4F3017] tabular-nums">
                      ₹
                      {sub.planTotal
                        ? Math.round(sub.planTotal).toLocaleString('en-IN')
                        : perDeliveryTotal}
                    </p>
                    <p className="text-[10px] text-[#665B4B]">
                      {sub.planTotal
                        ? sub.billingCycle === 'annual'
                          ? 'per year'
                          : sub.billingCycle === 'monthly'
                            ? 'per 30 days'
                            : 'per delivery'
                        : 'per delivery'}
                    </p>
                  </div>
                </div>

                <div className="space-y-1 text-[11px] text-[#665B4B]">
                  <p className="flex items-start gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#5E8439] shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{sub.address}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#5E8439] shrink-0" />
                    <span className="tabular-nums">{sub.phone}</span>
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1.5">
                    <span className="font-semibold text-[#13361C] flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#5E8439]" />
                      Next 7 Days
                    </span>
                    <span className="text-[#665B4B] tabular-nums">
                      {sub.status === 'Active' && nextDelivery
                        ? `Next: ${formatDisplayDate(nextDelivery)}`
                        : sub.status === 'Paused' && sub.pausedUntil
                          ? `Paused until ${formatDisplayDate(sub.pausedUntil)}`
                          : sub.status === 'Paused'
                            ? 'Paused indefinitely'
                            : 'Cancelled'}
                    </span>
                  </div>

                  <div className="grid grid-cols-7 gap-1.5">
                    {strip.map((day) => (
                      <div
                        key={day.dateStr}
                        title={`${formatDisplayDate(day.dateStr)}: ${
                          day.delivers
                            ? 'Scheduled delivery'
                            : day.paused
                              ? 'Paused'
                              : 'No delivery'
                        }`}
                        className={`rounded-lg py-1.5 text-center border text-[10px] leading-tight ${
                          day.delivers
                            ? 'bg-[#13361C] text-[#FBF6E9] border-[#13361C]'
                            : day.paused
                              ? 'bg-[#FDF6E3] text-[#8C6416] border-[#B68B38]/40'
                              : 'bg-[#FAF6EC] text-[#8E816C] border-[#EFE7D6]'
                        } ${day.isToday ? 'ring-1 ring-[#B68B38] ring-offset-1' : ''}`}
                      >
                        <div className="font-medium opacity-85">{day.dayShort}</div>
                        <div className="font-bold text-[11px] tabular-nums mt-0.5">
                          {day.dayNum}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {sub.notes && (
                  <p className="text-[11px] text-[#665B4B] italic border-t border-[#EFE7D6] pt-2">
                    Note: {sub.notes}
                  </p>
                )}

                <div className="mt-auto pt-1 flex flex-wrap gap-2">
                  {sub.status === 'Active' ? (
                    <button
                      type="button"
                      onClick={() => setPausingSub(sub)}
                      aria-label={`Pause subscription for ${sub.customerName}`}
                      className="flex-1 min-w-[96px] py-2 px-3 rounded-xl border border-[#D9C79B] text-xs font-semibold text-[#8C6416] bg-[#FDF6E3]/60 hover:bg-[#FDF6E3] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <PauseCircle className="w-3.5 h-3.5" />
                      <span>Pause</span>
                    </button>
                  ) : sub.status === 'Paused' ? (
                    <button
                      type="button"
                      onClick={() => void handleResume(sub)}
                      aria-label={`Resume subscription for ${sub.customerName}`}
                      className="flex-1 min-w-[96px] py-2 px-3 rounded-xl bg-[#5E8439] text-white text-xs font-bold hover:bg-[#4E6E2F] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <PlayCircle className="w-3.5 h-3.5" />
                      <span>Resume</span>
                    </button>
                  ) : null}

                  {sub.frequency === 'alternate_days' && sub.status !== 'Cancelled' && (
                    <button
                      type="button"
                      onClick={() => void handleFlipAlternateDay(sub)}
                      aria-label={`Flip alternate day for ${sub.customerName}`}
                      className="flex-1 min-w-[110px] py-2 px-3 rounded-xl bg-[#F4EDE0] text-xs font-semibold text-[#13361C] hover:bg-[#EDE2C6] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>Flip Alt Day</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setInvoiceSub(sub)}
                    aria-label={`View bill for ${sub.customerName}`}
                    className="flex-1 min-w-[82px] py-2 px-3 rounded-xl border border-[#B68B38]/60 bg-[#FAF6EC] text-xs font-semibold text-[#13361C] hover:bg-[#F1E8D2] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#B68B38]" />
                    <span>Bill</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingSub(sub)}
                    aria-label={`Modify subscription for ${sub.customerName}`}
                    className="flex-1 min-w-[96px] py-2 px-3 rounded-xl bg-[#13361C] text-[#FBF6E9] text-xs font-bold hover:bg-[#0E2915] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#E6D4A3]" />
                    <span>Modify</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {pausingSub && (
        <PauseSubscriptionModal
          subscription={pausingSub}
          todayStr={todayStr}
          onClose={() => setPausingSub(null)}
          onConfirm={async (pausedUntil, note) => {
            await onUpdateSubscription(pausingSub.id, {
              status: 'Paused',
              pausedFrom: todayStr,
              pausedUntil: pausedUntil || undefined,
              notes: note.trim() || pausingSub.notes,
            });
            onNotify(
              pausedUntil
                ? `Paused ${pausingSub.customerName} until ${formatDisplayDate(pausedUntil)}`
                : `Paused ${pausingSub.customerName}'s subscription`,
              'success'
            );
            setPausingSub(null);
          }}
        />
      )}

      {editingSub && (
        <EditSubscriptionModal
          subscription={editingSub}
          onClose={() => setEditingSub(null)}
          onSave={async (patch) => {
            await onUpdateSubscription(editingSub.id, patch);
            onNotify(`Updated ${editingSub.customerName}'s subscription`, 'success');
            setEditingSub(null);
          }}
        />
      )}

      {invoiceSub && (
        <InvoiceModal
          invoice={buildSubscriptionInvoice(invoiceSub)}
          onClose={() => setInvoiceSub(null)}
          onDownloaded={(filename) => onNotify(`Saved ${filename}`, 'success')}
        />
      )}
    </div>
  );
};

interface PauseSubscriptionModalProps {
  subscription: MilkSubscription;
  todayStr: string;
  onClose: () => void;
  onConfirm: (pausedUntil: string, note: string) => Promise<void>;
}

const PauseSubscriptionModal: React.FC<PauseSubscriptionModalProps> = ({
  subscription,
  todayStr,
  onClose,
  onConfirm,
}) => {
  const [pausedUntil, setPausedUntil] = useState<string>(
    addDaysToDateString(todayStr, 3)
  );
  const [indefinite, setIndefinite] = useState(false);
  const [note, setNote] = useState(subscription.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!indefinite && (!pausedUntil || pausedUntil < todayStr)) {
      setError('Please pick a resume date on or after today.');
      return;
    }
    setError(null);
    void onConfirm(indefinite ? '' : pausedUntil, note);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0E2915]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-sub-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#FAF6EC] rounded-2xl border border-[#D9C79B] shadow-2xl overflow-hidden"
      >
        <div className="bg-gradient-to-br from-[#13361C] to-[#0E2915] text-[#FBF6E9] px-5 py-4 flex items-center justify-between gap-2 border-b-2 border-[#B68B38]/60">
          <div className="min-w-0">
            <h3 id="pause-sub-title" className="font-display text-lg font-semibold">
              Pause Subscription
            </h3>
            <p className="text-xs text-[#E6D4A3] truncate">
              {subscription.customerName} · {subscription.productTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pause dialog"
            className="p-1.5 rounded-full hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <label className="flex items-center gap-2 text-xs font-semibold text-[#13361C] cursor-pointer">
            <input
              type="checkbox"
              checked={indefinite}
              onChange={(e) => setIndefinite(e.target.checked)}
              className="rounded border-[#D9C79B] text-[#13361C] focus:ring-[#13361C]"
            />
            Pause indefinitely (resume manually later)
          </label>

          {!indefinite && (
            <div>
              <label
                htmlFor="pause-until-date"
                className="block text-xs font-bold uppercase tracking-wider text-[#4F3017] mb-1.5"
              >
                Pause Until (inclusive)
              </label>
              <input
                id="pause-until-date"
                type="date"
                min={todayStr}
                value={pausedUntil}
                onChange={(e) => setPausedUntil(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#D9C79B] px-3 py-2 text-sm font-medium text-[#13361C] focus:outline-none focus:ring-2 focus:ring-[#13361C]/30"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="pause-note"
              className="block text-xs font-bold uppercase tracking-wider text-[#4F3017] mb-1.5"
            >
              Reason / Delivery Note (optional)
            </label>
            <input
              id="pause-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Travelling out of town"
              className="w-full rounded-xl bg-white border border-[#D9C79B] px-3 py-2 text-sm text-[#13361C] focus:outline-none focus:ring-2 focus:ring-[#13361C]/30"
            />
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-700" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="px-5 py-3.5 bg-white border-t border-[#E3D7BC] flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#D9C79B] text-xs font-semibold text-[#4F3017] hover:bg-[#F4EDE0]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#B68B38] text-white text-xs font-bold hover:bg-[#9E762C]"
          >
            Confirm Pause
          </button>
        </div>
      </form>
    </div>
  );
};

interface EditSubscriptionModalProps {
  subscription: MilkSubscription;
  onClose: () => void;
  onSave: (patch: Partial<Omit<MilkSubscription, 'id'>>) => Promise<void>;
}

const EditSubscriptionModal: React.FC<EditSubscriptionModalProps> = ({
  subscription,
  onClose,
  onSave,
}) => {
  const [productId, setProductId] = useState(subscription.productId);
  const [quantity, setQuantity] = useState(subscription.quantity);
  const [frequency, setFrequency] = useState<SubscriptionFrequency>(
    subscription.frequency
  );
  const [startDate, setStartDate] = useState(subscription.startDate);
  const [deliverySlot, setDeliverySlot] = useState<DeliverySlot>(
    subscription.deliverySlot
  );
  const [status, setStatus] = useState<SubscriptionStatus>(subscription.status);
  const [pausedFrom, setPausedFrom] = useState(subscription.pausedFrom ?? '');
  const [pausedUntil, setPausedUntil] = useState(subscription.pausedUntil ?? '');
  const [notes, setNotes] = useState(subscription.notes ?? '');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateSubscriptionEdit({
      quantity,
      startDate,
      frequency,
      customDays: subscription.customDays,
      dailyQuantities: subscription.dailyQuantities,
      pausedFrom: status === 'Paused' && pausedFrom ? pausedFrom : undefined,
      pausedUntil: status === 'Paused' && pausedUntil ? pausedUntil : undefined,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    const selectedProduct =
      MILK_PRODUCTS.find((p) => p.id === productId) ?? MILK_PRODUCTS[0];
    setError(null);

    void onSave({
      productId: selectedProduct.id,
      productTitle: selectedProduct.title,
      unitPrice: selectedProduct.priceValue,
      quantity,
      frequency,
      startDate,
      deliverySlot,
      status,
      pausedFrom: status === 'Paused' && pausedFrom ? pausedFrom : undefined,
      pausedUntil: status === 'Paused' && pausedUntil ? pausedUntil : undefined,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0E2915]/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-sub-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] bg-[#FAF6EC] rounded-2xl border border-[#D9C79B] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="bg-gradient-to-br from-[#13361C] to-[#0E2915] text-[#FBF6E9] px-5 py-4 flex items-center justify-between gap-2 border-b-2 border-[#B68B38]/60 shrink-0">
          <div className="min-w-0">
            <h3 id="edit-sub-title" className="font-display text-lg font-semibold">
              Modify Subscription
            </h3>
            <p className="text-xs text-[#E6D4A3] truncate">
              {subscription.customerName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modify dialog"
            className="p-1.5 rounded-full hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="edit-sub-product"
                className="block text-xs font-bold uppercase tracking-wider text-[#4F3017] mb-1"
              >
                Milk Type
              </label>
              <select
                id="edit-sub-product"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#D9C79B] px-3 py-2 text-sm font-semibold text-[#13361C] focus:outline-none focus:ring-2 focus:ring-[#13361C]/30"
              >
                {MILK_PRODUCTS.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.title} ({product.price})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-sub-qty"
                className="block text-xs font-bold uppercase tracking-wider text-[#4F3017] mb-1"
              >
                Bottles / Delivery
              </label>
              <input
                id="edit-sub-qty"
                type="number"
                min={1}
                max={20}
                step={1}
                value={quantity}
                onChange={(e) => setQuantity(Number.parseInt(e.target.value, 10) || 0)}
                className="w-full rounded-xl bg-white border border-[#D9C79B] px-3 py-2 text-sm font-semibold text-[#13361C] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#13361C]/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="edit-sub-frequency"
                className="block text-xs font-bold uppercase tracking-wider text-[#4F3017] mb-1"
              >
                Schedule
              </label>
              <select
                id="edit-sub-frequency"
                value={frequency}
                onChange={(e) =>
                  setFrequency(e.target.value as SubscriptionFrequency)
                }
                className="w-full rounded-xl bg-white border border-[#D9C79B] px-3 py-2 text-sm font-semibold text-[#13361C] focus:outline-none focus:ring-2 focus:ring-[#13361C]/30"
              >
                {FREQUENCY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-sub-start"
                className="block text-xs font-bold uppercase tracking-wider text-[#4F3017] mb-1"
              >
                {frequency === 'alternate_days'
                  ? 'Alternate Anchor Date'
                  : 'Start Date'}
              </label>
              <input
                id="edit-sub-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl bg-white border border-[#D9C79B] px-3 py-2 text-sm font-medium text-[#13361C] focus:outline-none focus:ring-2 focus:ring-[#13361C]/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="edit-sub-slot"
                className="block text-xs font-bold uppercase tracking-wider text-[#4F3017] mb-1"
              >
                Delivery Slot
              </label>
              <select
                id="edit-sub-slot"
                value={deliverySlot}
                onChange={(e) => setDeliverySlot(e.target.value as DeliverySlot)}
                className="w-full rounded-xl bg-white border border-[#D9C79B] px-3 py-2 text-sm font-medium text-[#13361C] focus:outline-none focus:ring-2 focus:ring-[#13361C]/30"
              >
                {DELIVERY_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-sub-status"
                className="block text-xs font-bold uppercase tracking-wider text-[#4F3017] mb-1"
              >
                Status
              </label>
              <select
                id="edit-sub-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as SubscriptionStatus)}
                className="w-full rounded-xl bg-white border border-[#D9C79B] px-3 py-2 text-sm font-semibold text-[#13361C] focus:outline-none focus:ring-2 focus:ring-[#13361C]/30"
              >
                <option value="Active">Active</option>
                <option value="Paused">Paused</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          {status === 'Paused' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 rounded-xl bg-[#FDF6E3] border border-[#B68B38]/30 p-3">
              <div>
                <label
                  htmlFor="edit-pause-from"
                  className="block text-xs font-bold text-[#8C6416] mb-1"
                >
                  Paused From
                </label>
                <input
                  id="edit-pause-from"
                  type="date"
                  value={pausedFrom}
                  onChange={(e) => setPausedFrom(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#D9C79B] px-3 py-2 text-xs text-[#13361C]"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-pause-until"
                  className="block text-xs font-bold text-[#8C6416] mb-1"
                >
                  Paused Until (optional)
                </label>
                <input
                  id="edit-pause-until"
                  type="date"
                  value={pausedUntil}
                  onChange={(e) => setPausedUntil(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#D9C79B] px-3 py-2 text-xs text-[#13361C]"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="edit-sub-notes"
              className="block text-xs font-bold uppercase tracking-wider text-[#4F3017] mb-1"
            >
              Delivery Instructions
            </label>
            <textarea
              id="edit-sub-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Ring bell once, keep inside milk box"
              className="w-full rounded-xl bg-white border border-[#D9C79B] px-3 py-2 text-sm text-[#13361C] focus:outline-none focus:ring-2 focus:ring-[#13361C]/30 resize-none"
            />
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-700" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="px-5 py-3.5 bg-white border-t border-[#E3D7BC] flex justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#D9C79B] text-xs font-semibold text-[#4F3017] hover:bg-[#F4EDE0]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#13361C] text-[#FBF6E9] text-xs font-bold hover:bg-[#0E2915]"
          >
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
};
