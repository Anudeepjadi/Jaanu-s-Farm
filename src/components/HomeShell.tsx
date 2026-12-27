import React, { useState } from 'react';
import { Home, ReceiptText, Bike, ShoppingCart, User, CalendarClock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { HomeTab, OrderRecord } from '../types';
import { BrandLogo } from './BrandLogo';
import { ShopView } from './ShopView';
import { OrdersScreen } from './OrdersScreen';
import { DeliveryScreen } from './DeliveryScreen';
import { CartScreen } from './CartScreen';
import { ProfileScreen } from './ProfileScreen';
import { LocationPickerScreen } from './LocationPickerScreen';
import { ManageAddressesScreen } from './ManageAddressesScreen';
import { PaymentMethodsScreen } from './PaymentMethodsScreen';
import { UserSubscriptionsScreen } from './UserSubscriptionsScreen';

interface HomeShellProps {
  onLogout: () => void;
}

export const HomeShell: React.FC<HomeShellProps> = ({ onLogout }) => {
  const { cart, activeOrder, locationCoords, updateLocation } = useApp();

  const [tab, setTab] = useState<HomeTab>('home');
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [showAddresses, setShowAddresses] = useState(false);
  const [showPayments, setShowPayments] = useState(false);
  const [trackingOrder, setTrackingOrder] = useState<OrderRecord | null>(null);
  const [lastPlacedOrderId, setLastPlacedOrderId] = useState<string | null>(
    null
  );

  const displayedOrderId =
    trackingOrder?.id || lastPlacedOrderId || activeOrder?.id || null;
  const displayedLat =
    trackingOrder?.latitude ?? activeOrder?.latitude ?? 17.385;
  const displayedLng =
    trackingOrder?.longitude ?? activeOrder?.longitude ?? 78.4867;

  const navItems: { id: HomeTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'plans', label: 'Plans', icon: CalendarClock },
    { id: 'orders', label: 'Orders', icon: ReceiptText },
    { id: 'tracking', label: 'Tracking', icon: Bike },
    { id: 'cart', label: 'Cart', icon: ShoppingCart },
    { id: 'profile', label: 'Profile', icon: User },
  ];
  const mobileNavItems = navItems.filter((n) => n.id !== 'plans');

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6EC]">
      {/* Desktop Top Navigation Bar with Jaanu's Farm Logo */}
      <header className="hidden md:flex sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-[#E3D7BC] px-6">
        <div className="max-w-5xl w-full mx-auto flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setTrackingOrder(null);
              setTab('home');
            }}
            className="flex items-center gap-2.5 shrink-0 focus:outline-none group"
          >
            <BrandLogo size="sm" />
            <span className="font-display text-xl font-semibold text-[#13361C] tracking-tight whitespace-nowrap">
              Jaanu&apos;s Farm
            </span>
          </button>

          <nav className="flex items-center gap-7 text-sm font-semibold">
            {navItems
              .filter((n) => n.id !== 'cart')
              .map((n) => {
                const active = tab === n.id;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      setTrackingOrder(null);
                      setTab(n.id);
                    }}
                    className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                      active
                        ? 'text-[#13361C] border-[#5E8439]'
                        : 'text-[#665B4B] border-transparent hover:text-[#13361C]'
                    }`}
                  >
                    {n.label}
                  </button>
                );
              })}
          </nav>

          <button
            type="button"
            onClick={() => {
              setTrackingOrder(null);
              setTab('cart');
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#13361C] text-[#FBF6E9] text-sm font-semibold hover:bg-[#0E2915] transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Cart</span>
            {cart.length > 0 && (
              <span className="ml-0.5 tabular-nums">({cart.length})</span>
            )}
          </button>
        </div>
      </header>

      <main className="flex-1">
        {tab === 'home' && (
          <ShopView
            onOpenLocationPicker={() => setShowLocationPicker(true)}
            onViewCart={() => setTab('cart')}
            onOpenPlans={() => setTab('plans')}
          />
        )}

        {tab === 'plans' && <UserSubscriptionsScreen />}

        {tab === 'orders' && (
          <OrdersScreen
            onTrackOrder={(order) => {
              setTrackingOrder(order);
              setTab('tracking');
            }}
          />
        )}

        {tab === 'tracking' &&
          (displayedOrderId ? (
            <DeliveryScreen
              orderId={displayedOrderId}
              customerLat={displayedLat}
              customerLng={displayedLng}
              onBack={() => {
                setTrackingOrder(null);
                setTab('home');
              }}
            />
          ) : (
            <NoActiveOrderPlaceholder onBrowse={() => setTab('home')} />
          ))}

        {tab === 'cart' && (
          <CartScreen
            onChangeAddress={() => setShowLocationPicker(true)}
            onOrderPlaced={(orderId) => {
              setLastPlacedOrderId(orderId);
              setTrackingOrder(null);
              setTab('tracking');
            }}
          />
        )}

        {tab === 'profile' && (
          <ProfileScreen
            onOpenOrders={() => setTab('orders')}
            onOpenPlans={() => setTab('plans')}
            onOpenAddresses={() => setShowAddresses(true)}
            onOpenPayments={() => setShowPayments(true)}
            onLogout={onLogout}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/98 backdrop-blur border-t border-[#E3D7BC] grid grid-cols-5">
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTrackingOrder(null);
                setTab(item.id);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                isActive ? 'text-[#13361C]' : 'text-[#665B4B]'
              }`}
            >
              <span className="relative">
                <Icon className="w-5 h-5" />
                {item.id === 'cart' && cart.length > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#4F3017] text-[#FBF6E9] text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {cart.length}
                  </span>
                )}
              </span>
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {showLocationPicker && (
        <LocationPickerScreen
          initialCoords={locationCoords}
          onBack={() => setShowLocationPicker(false)}
          onConfirm={(coords) => {
            void updateLocation(coords);
            setShowLocationPicker(false);
          }}
        />
      )}

      {showAddresses && (
        <ManageAddressesScreen onBack={() => setShowAddresses(false)} />
      )}

      {showPayments && (
        <PaymentMethodsScreen onBack={() => setShowPayments(false)} />
      )}
    </div>
  );
};

const NoActiveOrderPlaceholder: React.FC<{ onBrowse: () => void }> = ({
  onBrowse,
}) => (
  <div className="min-h-[calc(100dvh-8rem)] flex flex-col bg-[#FAF6EC]">
    <header className="h-14 bg-white border-b border-[#E3D7BC] flex items-center justify-center gap-2">
      <BrandLogo size="xs" />
      <h1 className="font-display text-xl font-semibold text-[#13361C]">
        Track Order
      </h1>
    </header>
    <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
      <BrandLogo size="lg" className="mb-6 opacity-90" />
      <h2 className="font-display text-2xl font-semibold text-[#13361C]">
        No Active Orders
      </h2>
      <p className="mt-2 text-sm text-[#665B4B] max-w-xs leading-relaxed">
        Place an order and follow your fresh milk delivery live from Jaanu&apos;s
        Farm to your doorstep.
      </p>
      <button
        type="button"
        onClick={onBrowse}
        className="mt-6 px-6 py-2.5 rounded-xl bg-[#13361C] text-[#FBF6E9] text-sm font-semibold hover:bg-[#0E2915] transition-colors"
      >
        Browse Fresh Milk
      </button>
    </div>
  </div>
);
