import React, { useEffect, useState } from 'react';
import {
  LogOut,
  ShoppingCart,
  IndianRupee,
  CheckCircle2,
  LocateFixed,
  LocateOff,
  Map as MapIcon,
  User as UserIcon,
  Download,
  CalendarClock,
  FileText,
} from 'lucide-react';
import {
  subscribeAllOrders,
  subscribeAllSubscriptions,
  updateSubscription,
  updateOrderStatus,
  updateOrderPaymentStatus,
  updateDeliveryPartnerLocation,
  clearDeliveryPartnerLocation,
} from '../services/dataService';
import { startTracking, stopTracking } from '../services/locationService';
import { useApp } from '../context/AppContext';
import {
  ORDER_STATUS_SEQUENCE,
  formatOrderCode,
  type MilkSubscription,
  type OrderRecord,
  type OrderStatus,
} from '../types';
import { BrandLogo } from './BrandLogo';
import { DeliveryScreen } from './DeliveryScreen';
import { ManageLoginsScreen } from './ManageLoginsScreen';
import { MonthlyReportPanel } from './MonthlyReportPanel';
import { SubscriptionsTab } from './SubscriptionsTab';
import { InvoiceModal } from './InvoiceModal';
import { buildOrderInvoice } from '../utils/invoice';

interface AdminDashboardProps {
  onLogout: () => void;
}

function getStatusTextClass(status: string): string {
  switch (status) {
    case 'Delivered':
      return 'text-[#13361C]';
    case 'Cancelled':
      return 'text-red-700';
    case 'On the Way':
      return 'text-blue-800';
    default:
      return 'text-[#B68B38]';
  }
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onLogout }) => {
  const { showToast } = useApp();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [subscriptions, setSubscriptions] = useState<MilkSubscription[]>([]);
  const [activeTab, setActiveTab] = useState<'orders' | 'subscriptions'>('orders');
  const [broadcastingOrderId, setBroadcastingOrderId] = useState<string | null>(
    null
  );
  const [viewingOrder, setViewingOrder] = useState<OrderRecord | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);
  const [showManageUsers, setShowManageUsers] = useState(false);
  const [showReports, setShowReports] = useState(false);

  useEffect(() => {
    const unsub = subscribeAllOrders(setOrders);
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsub = subscribeAllSubscriptions(setSubscriptions);
    return () => unsub();
  }, []);

  useEffect(() => {
    return () => stopTracking();
  }, []);

  const handleStartBroadcasting = async (orderId: string) => {
    if (broadcastingOrderId) {
      await clearDeliveryPartnerLocation(broadcastingOrderId);
      stopTracking();
    }

    const started = startTracking(
      (coords) => {
        void updateDeliveryPartnerLocation(orderId, coords);
      },
      () => {
        showToast(
          'Location permission denied. Cannot start tracking.',
          'error'
        );
        setBroadcastingOrderId(null);
      }
    );

    if (!started) {
      showToast('Location permission denied. Cannot start tracking.', 'error');
      return;
    }

    await updateOrderStatus(orderId, 'Picked Up');
    setBroadcastingOrderId(orderId);
    showToast('GPS broadcasting started', 'success');
  };

  const handleStopBroadcasting = async () => {
    if (broadcastingOrderId) {
      await clearDeliveryPartnerLocation(broadcastingOrderId);
    }
    stopTracking();
    setBroadcastingOrderId(null);
  };

  const handleAdvanceStatus = async (
    orderId: string,
    currentStatus: OrderStatus
  ) => {
    const idx = ORDER_STATUS_SEQUENCE.indexOf(currentStatus);
    if (idx < 0 || idx >= ORDER_STATUS_SEQUENCE.length - 1) return;
    const nextStatus = ORDER_STATUS_SEQUENCE[idx + 1];
    await updateOrderStatus(orderId, nextStatus);
    if (nextStatus === 'Delivered' && broadcastingOrderId === orderId) {
      await handleStopBroadcasting();
    }
  };

  const activeOrders = orders.filter(
    (o) => o.status !== 'Delivered' && o.status !== 'Cancelled'
  );
  const pastOrders = orders
    .filter((o) => o.status === 'Delivered' || o.status === 'Cancelled')
    .slice(0, 5);
  const totalRevenue = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + (o.total || 0), 0);
  const deliveredCount = orders.filter((o) => o.status === 'Delivered').length;
  const activeSubscriptionCount = subscriptions.filter(
    (s) => s.status === 'Active'
  ).length;

  return (
    <div className="min-h-screen bg-[#FAF6EC] flex flex-col">
      <header className="bg-gradient-to-br from-[#13361C] to-[#0E2915] text-[#FBF6E9] border-b-2 border-[#B68B38]/60">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" ring={false} className="ring-1 ring-[#E6D4A3]" />
            <div>
              <h1 className="font-display text-lg sm:text-xl font-semibold leading-tight whitespace-nowrap">
                Jaanu&apos;s Farm Admin
              </h1>
              <p className="text-[10px] text-[#E6D4A3] italic leading-tight">
                Pure as Mother&apos;s Milk
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {broadcastingOrderId && (
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#E6D4A3] whitespace-nowrap">
                <LocateFixed className="w-3.5 h-3.5" />
                Live GPS
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                void handleStopBroadcasting();
                onLogout();
              }}
              aria-label="Logout"
              className="p-2 rounded-full hover:bg-white/10 transition-colors"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-4 pb-6 pt-3 grid grid-cols-3 gap-4 text-center">
          <div className="flex flex-col items-center">
            <ShoppingCart className="w-5 h-5 text-[#E6D4A3] mb-1.5" />
            <p className="text-2xl font-bold tabular-nums">{orders.length}</p>
            <p className="text-xs text-[#DCE5D8]">Orders</p>
          </div>
          <div className="flex flex-col items-center">
            <IndianRupee className="w-5 h-5 text-[#E6D4A3] mb-1.5" />
            <p className="text-2xl font-bold tabular-nums">
              ₹{totalRevenue.toFixed(0)}
            </p>
            <p className="text-xs text-[#DCE5D8]">Revenue</p>
          </div>
          <div className="flex flex-col items-center">
            <CheckCircle2 className="w-5 h-5 text-[#E6D4A3] mb-1.5" />
            <p className="text-2xl font-bold tabular-nums">{deliveredCount}</p>
            <p className="text-xs text-[#DCE5D8]">Delivered</p>
          </div>
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto px-4 py-6 space-y-6 flex-1">
        {broadcastingOrderId && (
          <div className="rounded-2xl p-4 bg-[#13361C] text-[#FBF6E9] border border-[#5E8439]/40 shadow-md flex items-center gap-3.5">
            <LocateFixed className="w-6 h-6 text-[#E6D4A3] shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold">Broadcasting Your Location</p>
              <p className="text-xs text-[#E6D4A3] tabular-nums">
                {formatOrderCode(broadcastingOrderId)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleStopBroadcasting()}
              className="px-4 py-2 rounded-lg bg-[#FBF6E9] text-[#13361C] text-xs font-bold hover:bg-[#EDE2C6] transition-colors whitespace-nowrap"
            >
              Stop
            </button>
          </div>
        )}

        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3D7BC] pb-3"
        >
          <div
            role="tablist"
            aria-label="Admin sections"
            className="inline-flex items-center gap-1 bg-white p-1 rounded-xl border border-[#E3D7BC]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'orders'}
              onClick={() => setActiveTab('orders')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'orders'
                  ? 'bg-[#13361C] text-[#FBF6E9]'
                  : 'text-[#4F3017] hover:bg-[#FAF6EC]'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Orders ({activeOrders.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'subscriptions'}
              onClick={() => setActiveTab('subscriptions')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'subscriptions'
                  ? 'bg-[#13361C] text-[#FBF6E9]'
                  : 'text-[#4F3017] hover:bg-[#FAF6EC]'
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5" />
              <span>Subscriptions ({activeSubscriptionCount})</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowReports(true)}
              aria-label="Export monthly CSV reports"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#13361C] text-[#FBF6E9] text-xs font-bold hover:bg-[#0E2915] transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#E6D4A3]" />
              <span>Export Reports</span>
            </button>
            <button
              type="button"
              onClick={() => setShowManageUsers(true)}
              className="text-sm font-semibold text-[#4F3017] hover:underline whitespace-nowrap"
            >
              Manage Users
            </button>
          </div>
        </div>

        {activeTab === 'orders' ? (
          <>
            <section>
              <h2 className="font-display text-xl font-semibold text-[#13361C] mb-3.5">
                Active Orders
              </h2>

              {activeOrders.length === 0 ? (
                <div className="py-12 text-center bg-white rounded-2xl border border-[#E3D7BC] text-[#665B4B] text-sm">
                  No active orders right now
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeOrders.map((order) => (
                    <AdminOrderCard
                      key={order.id}
                      order={order}
                      isBroadcasting={broadcastingOrderId === order.id}
                      onAdvanceStatus={() =>
                        void handleAdvanceStatus(order.id, order.status)
                      }
                      onViewMap={() => setViewingOrder(order)}
                      onViewBill={() => setInvoiceOrder(order)}
                      onStartGps={() => void handleStartBroadcasting(order.id)}
                      onStopGps={() => void handleStopBroadcasting()}
                      onMarkPaid={() => {
                        void updateOrderPaymentStatus(order.id, 'Paid');
                        showToast('Marked payment as Paid', 'success');
                      }}
                    />
                  ))}
                </div>
              )}
            </section>

            {pastOrders.length > 0 && (
              <section>
                <h2 className="font-display text-lg font-semibold text-[#13361C] mb-3">
                  Recent Orders
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pastOrders.map((order) => (
                    <AdminOrderCard
                      key={order.id}
                      order={order}
                      isBroadcasting={false}
                      onAdvanceStatus={() => {}}
                      onViewMap={() => setViewingOrder(order)}
                      onViewBill={() => setInvoiceOrder(order)}
                      onStartGps={() => {}}
                      onStopGps={() => {}}
                      onMarkPaid={() => {
                        void updateOrderPaymentStatus(order.id, 'Paid');
                        showToast('Marked payment as Paid', 'success');
                      }}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <SubscriptionsTab
            subscriptions={subscriptions}
            onUpdateSubscription={updateSubscription}
            onNotify={showToast}
          />
        )}
      </main>

      {viewingOrder && (
        <DeliveryScreen
          orderId={viewingOrder.id}
          customerLat={viewingOrder.latitude}
          customerLng={viewingOrder.longitude}
          onBack={() => setViewingOrder(null)}
          fullScreen
        />
      )}

      {showManageUsers && (
        <ManageLoginsScreen onBack={() => setShowManageUsers(false)} />
      )}

      {showReports && (
        <MonthlyReportPanel
          orders={orders}
          onClose={() => setShowReports(false)}
          onExported={(filename) => showToast(`Exported ${filename}`, 'success')}
        />
      )}

      {invoiceOrder && (
        <InvoiceModal
          invoice={buildOrderInvoice(invoiceOrder)}
          onClose={() => setInvoiceOrder(null)}
          onDownloaded={(filename) => showToast(`Saved ${filename}`, 'success')}
        />
      )}
    </div>
  );
};

interface AdminOrderCardProps {
  order: OrderRecord;
  isBroadcasting: boolean;
  onAdvanceStatus: () => void;
  onViewMap: () => void;
  onViewBill: () => void;
  onStartGps: () => void;
  onStopGps: () => void;
  onMarkPaid: () => void;
}

const AdminOrderCard: React.FC<AdminOrderCardProps> = ({
  order,
  isBroadcasting,
  onAdvanceStatus,
  onViewMap,
  onViewBill,
  onStartGps,
  onStopGps,
  onMarkPaid,
}) => {
  const code = formatOrderCode(order.id);
  const isActive = order.status !== 'Delivered' && order.status !== 'Cancelled';
  const currentIdx = ORDER_STATUS_SEQUENCE.indexOf(order.status);
  const nextStatus =
    currentIdx >= 0 && currentIdx < ORDER_STATUS_SEQUENCE.length - 1
      ? ORDER_STATUS_SEQUENCE[currentIdx + 1]
      : null;

  return (
    <article
      className={`bg-white rounded-2xl p-4 border ${
        isBroadcasting ? 'border-[#13361C] ring-1 ring-[#13361C]' : 'border-[#E3D7BC]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#13361C] tabular-nums">
          {code}
        </h3>
        <span className={`text-xs font-bold ${getStatusTextClass(order.status)}`}>
          {order.status}
        </span>
      </div>

      <hr className="border-[#EFE7D6] my-3" />

      <div className="flex items-center gap-2 text-xs text-[#665B4B]">
        <UserIcon className="w-4 h-4 text-[#5E8439] shrink-0" />
        <span className="flex-1 truncate">{order.address || 'No address'}</span>
        <span className="text-sm font-bold text-[#4F3017] tabular-nums shrink-0">
          ₹{order.total}
        </span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#665B4B]">
        <span className="truncate">
          {order.paymentDetails || order.paymentMethod || 'UPI'}
          {order.transactionId ? ` · ${order.transactionId}` : ''}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`font-bold ${
              order.paymentStatus === 'Paid'
                ? 'text-[#5E8439]'
                : order.paymentStatus === 'Refunded'
                  ? 'text-blue-700'
                  : 'text-[#B68B38]'
            }`}
          >
            {order.paymentStatus === 'Pending'
              ? 'COD Pending'
              : order.paymentStatus || 'Paid'}
          </span>
          {order.paymentStatus === 'Pending' && order.status !== 'Cancelled' && (
            <button
              type="button"
              onClick={onMarkPaid}
              className="px-2 py-0.5 rounded-md border border-[#5E8439] text-[#13361C] font-semibold hover:bg-[#ECF4EE] transition-colors whitespace-nowrap"
            >
              Mark Paid
            </button>
          )}
        </div>
      </div>

      <div className="mt-3.5 space-y-2">
        <div className={`grid gap-2 ${isActive ? 'grid-cols-3' : 'grid-cols-1'}`}>
          {isActive && nextStatus && (
            <button
              type="button"
              onClick={onAdvanceStatus}
              className="py-2 px-2.5 rounded-xl border border-[#D9C79B] text-xs font-semibold text-[#4F3017] hover:bg-[#F4EDE0] transition-colors whitespace-nowrap truncate"
            >
              Mark: {nextStatus}
            </button>
          )}
          {isActive && (
            <button
              type="button"
              onClick={onViewMap}
              className="py-2 px-2.5 rounded-xl bg-[#F4EDE0] text-xs font-semibold text-[#13361C] hover:bg-[#EDE2C6] transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>Map</span>
            </button>
          )}
          <button
            type="button"
            onClick={onViewBill}
            aria-label={`View bill for order ${code}`}
            className="py-2 px-2.5 rounded-xl border border-[#B68B38]/60 bg-[#FAF6EC] text-xs font-semibold text-[#13361C] hover:bg-[#F1E8D2] transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 text-[#B68B38]" />
            <span>Bill</span>
          </button>
        </div>

        {isActive &&
          (isBroadcasting ? (
            <button
              type="button"
              onClick={onStopGps}
              className="w-full py-2.5 rounded-xl bg-red-700 text-white text-xs font-bold hover:bg-red-800 transition-colors flex items-center justify-center gap-1.5"
            >
              <LocateOff className="w-4 h-4" />
              <span>Stop GPS</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartGps}
              className="w-full py-2.5 rounded-xl bg-[#13361C] text-[#FBF6E9] text-xs font-bold hover:bg-[#0E2915] transition-colors flex items-center justify-center gap-1.5"
            >
              <LocateFixed className="w-4 h-4 text-[#E6D4A3]" />
              <span>Start GPS</span>
            </button>
          ))}
      </div>
    </article>
  );
};
