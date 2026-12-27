import React, { useState } from 'react';
import { format } from 'date-fns';
import { MapPin, LocateFixed, ArrowLeft, X, FileText } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { updateOrderStatus } from '../services/dataService';
import { formatOrderCode, type OrderRecord } from '../types';
import { buildOrderInvoice } from '../utils/invoice';
import { BrandLogo } from './BrandLogo';
import { InvoiceModal } from './InvoiceModal';

interface OrdersScreenProps {
  onTrackOrder: (order: OrderRecord) => void;
  onBack?: () => void;
}

type OrderTab = 'Active' | 'Delivered' | 'Cancelled';

function getStatusColor(status: string): string {
  switch (status) {
    case 'Delivered':
      return 'text-[#13361C]';
    case 'Cancelled':
      return 'text-red-700';
    case 'On the Way':
      return 'text-blue-800';
    case 'Picked Up':
      return 'text-[#5E8439]';
    default:
      return 'text-[#B68B38]';
  }
}

export const OrdersScreen: React.FC<OrdersScreenProps> = ({
  onTrackOrder,
  onBack,
}) => {
  const { user, orders, ordersLoading, showToast } = useApp();
  const [activeTab, setActiveTab] = useState<OrderTab>('Active');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);

  const filtered = orders.filter((o) => {
    if (activeTab === 'Active') {
      return o.status !== 'Delivered' && o.status !== 'Cancelled';
    }
    return o.status === activeTab;
  });

  const handleCancelOrder = async (order: OrderRecord) => {
    setCancellingId(order.id);
    try {
      await updateOrderStatus(order.id, 'Cancelled');
      showToast(
        order.paymentStatus === 'Paid'
          ? 'Order cancelled · Refund initiated'
          : 'Order cancelled'
      );
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="min-h-full bg-[#FAF6EC] pb-28">
      <header className="bg-white border-b border-[#E3D7BC] sticky top-0 md:top-16 z-20">
        <div className="max-w-2xl mx-auto">
          <div className="h-14 px-4 flex items-center justify-between">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back"
                className="p-2 -ml-2 rounded-full text-[#13361C] hover:bg-[#F4EDE0]"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            ) : (
              <div className="w-9" />
            )}
            <div className="flex items-center gap-2">
              <BrandLogo size="xs" />
              <h1 className="font-display text-xl font-semibold text-[#13361C]">
                My Orders
              </h1>
            </div>
            <div className="w-9" />
          </div>

          <div className="flex border-t border-[#EFE7D6]">
            {(['Active', 'Delivered', 'Cancelled'] as OrderTab[]).map((tab) => {
              const isSelected = activeTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`flex-1 py-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'border-[#13361C] text-[#13361C]'
                      : 'border-transparent text-[#665B4B] hover:text-[#13361C]'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-4">
        {ordersLoading ? (
          <div className="py-20 flex justify-center">
            <span className="w-7 h-7 border-2 border-[#13361C]/25 border-t-[#13361C] rounded-full animate-spin" />
          </div>
        ) : orders.length === 0 ? (
          <div className="py-24 text-center flex flex-col items-center">
            <BrandLogo size="lg" className="mb-4 opacity-85" />
            <p className="font-display text-lg font-semibold text-[#13361C]">
              No orders placed yet
            </p>
            <p className="mt-1 text-xs text-[#665B4B]">
              Fresh milk and dairy orders from Jaanu&apos;s Farm will appear
              here.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-24 flex flex-col items-center">
            <BrandLogo size="md" className="mb-3 opacity-80" />
            <p className="text-sm font-medium text-[#665B4B]">
              No {activeTab.toLowerCase()} orders
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filtered.map((order) => {
              const code = formatOrderCode(order.id);
              const dateLabel = format(
                new Date(order.timestamp || Date.now()),
                'MMM dd, hh:mm a'
              );
              const itemsSummary = order.items
                .map((i) => `${i.quantity}x ${i.title}`)
                .join(', ');
              const isActive =
                order.status !== 'Delivered' && order.status !== 'Cancelled';
              const canCancel =
                order.status === 'Placed' || order.status === 'Processing';

              return (
                <article
                  key={order.id}
                  className="bg-white rounded-2xl border border-[#E3D7BC] p-4 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <BrandLogo size="xs" />
                      <h2 className="text-sm font-bold text-[#13361C] tabular-nums tracking-tight">
                        {code}
                      </h2>
                    </div>
                    <span
                      className={`text-xs font-bold ${getStatusColor(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>
                  </div>

                  <p className="mt-2 text-xs text-[#665B4B] tabular-nums">
                    {dateLabel}
                    {order.paymentDetails
                      ? ` · ${order.paymentDetails}`
                      : order.paymentMethod
                        ? ` · ${order.paymentMethod}`
                        : ''}
                    {order.paymentStatus && (
                      <>
                        {' · '}
                        <span
                          className={`font-semibold ${
                            order.paymentStatus === 'Paid'
                              ? 'text-[#5E8439]'
                              : order.paymentStatus === 'Refunded'
                                ? 'text-blue-700'
                                : 'text-[#B68B38]'
                          }`}
                        >
                          {order.paymentStatus === 'Pending'
                            ? 'Pay on Delivery'
                            : order.paymentStatus}
                        </span>
                      </>
                    )}
                  </p>
                  {order.transactionId && (
                    <p className="mt-0.5 text-[11px] font-mono text-[#665B4B] tabular-nums">
                      Ref: {order.transactionId}
                    </p>
                  )}

                  <hr className="border-[#EFE7D6] my-3" />

                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm font-medium text-[#1B241C]">
                      {itemsSummary || 'Fresh dairy order'}
                    </p>
                    <p className="text-base font-bold text-[#4F3017] tabular-nums shrink-0">
                      ₹{order.total}
                    </p>
                  </div>

                  <div className="mt-2 flex items-center gap-1.5 text-xs text-[#665B4B]">
                    <MapPin className="w-3.5 h-3.5 text-[#5E8439] shrink-0" />
                    <span className="truncate">
                      {order.address || 'No address'}
                    </span>
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center gap-2">
                    {isActive && (
                      <button
                        type="button"
                        onClick={() => onTrackOrder(order)}
                        className="flex-1 min-w-[120px] py-2.5 px-4 rounded-xl bg-[#13361C] text-[#FBF6E9] text-xs sm:text-sm font-semibold hover:bg-[#0E2915] transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
                      >
                        <LocateFixed className="w-4 h-4 text-[#E6D4A3]" />
                        <span>Track Order</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setInvoiceOrder(order)}
                      className={`${
                        isActive ? 'py-2.5 px-3.5' : 'w-full py-2.5 px-4'
                      } rounded-xl border border-[#B68B38]/60 bg-[#FAF6EC] text-[#13361C] hover:bg-[#F1E8D2] text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap`}
                    >
                      <FileText className="w-4 h-4 text-[#B68B38]" />
                      <span>View Bill</span>
                    </button>
                    {isActive && canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === order.id}
                        onClick={() => void handleCancelOrder(order)}
                        className="py-2.5 px-3.5 rounded-xl border border-[#E3D7BC] text-[#4F3017] hover:text-red-700 hover:border-red-200 hover:bg-red-50 text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
                      >
                        <X className="w-4 h-4" />
                        <span>Cancel</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {invoiceOrder && (
        <InvoiceModal
          invoice={buildOrderInvoice(invoiceOrder, user ?? undefined)}
          onClose={() => setInvoiceOrder(null)}
          onDownloaded={(filename) => showToast(`Saved ${filename}`, 'success')}
        />
      )}
    </div>
  );
};
