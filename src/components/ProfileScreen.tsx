import React from 'react';
import {
  ShoppingBag,
  MapPin,
  CreditCard,
  Bell,
  Settings,
  ChevronRight,
  LogOut,
  CalendarClock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from './BrandLogo';

interface ProfileScreenProps {
  onOpenOrders: () => void;
  onOpenPlans: () => void;
  onOpenAddresses: () => void;
  onOpenPayments: () => void;
  onLogout: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  onOpenOrders,
  onOpenPlans,
  onOpenAddresses,
  onOpenPayments,
  onLogout,
}) => {
  const { user, showToast } = useApp();

  const items = [
    { label: 'Milk Subscriptions', icon: CalendarClock, action: onOpenPlans },
    { label: 'My Orders', icon: ShoppingBag, action: onOpenOrders },
    { label: 'Manage Addresses', icon: MapPin, action: onOpenAddresses },
    { label: 'Payment Methods', icon: CreditCard, action: onOpenPayments },
    {
      label: 'Notifications',
      icon: Bell,
      action: () => showToast('Order notifications are enabled', 'success'),
    },
    {
      label: 'Settings',
      icon: Settings,
      action: () => showToast('App preferences saved locally'),
    },
  ];

  return (
    <div className="min-h-full bg-[#FAF6EC] pb-28">
      <header className="bg-white border-b border-[#E3D7BC] h-14 flex items-center justify-center gap-2 sticky top-0 md:top-16 z-20">
        <BrandLogo size="xs" />
        <h1 className="font-display text-xl font-semibold text-[#13361C]">
          My Profile
        </h1>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6 sm:py-8">
        <div className="bg-white rounded-3xl border border-[#E3D7BC] p-7 flex flex-col items-center text-center">
          <div className="p-1.5 rounded-full bg-[#FAF6EC] ring-2 ring-[#D9C79B] mb-4">
            <BrandLogo size="lg" ring={false} />
          </div>
          <h2 className="font-display text-2xl font-semibold text-[#13361C]">
            {user?.name || 'Guest User'}
          </h2>
          <p className="mt-1 text-sm text-[#665B4B]">{user?.email || ''}</p>
          <p className="mt-2 text-xs font-medium text-[#4F3017] italic">
            Jaanu&apos;s Farm &middot; Pure as Mother&apos;s Milk
          </p>
        </div>

        <div className="mt-4 bg-white rounded-2xl border border-[#E3D7BC] divide-y divide-[#EFE7D6] overflow-hidden">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className="w-full px-5 py-4 flex items-center gap-4 hover:bg-[#FAF6EC] transition-colors text-left"
              >
                <Icon className="w-5 h-5 text-[#13361C] shrink-0" />
                <span className="flex-1 text-sm font-semibold text-[#1B241C]">
                  {item.label}
                </span>
                <ChevronRight className="w-4 h-4 text-[#665B4B] shrink-0" />
              </button>
            );
          })}

          <button
            type="button"
            onClick={onLogout}
            className="w-full px-5 py-4 flex items-center gap-4 hover:bg-red-50 transition-colors text-left"
          >
            <LogOut className="w-5 h-5 text-red-700 shrink-0" />
            <span className="flex-1 text-sm font-semibold text-red-700">
              Logout
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
