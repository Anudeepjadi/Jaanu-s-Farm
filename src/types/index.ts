export interface Product {
  id: string;
  title: string;
  image: string;
  price: string;
  priceValue: number;
  desc: string;
  tag: string;
  category: string;
}

export interface CartItem {
  title: string;
  price: string;
  image: string;
  quantity: number;
}

export type OrderStatus =
  | 'Placed'
  | 'Processing'
  | 'Picked Up'
  | 'On the Way'
  | 'Delivered'
  | 'Cancelled';

export type PaymentStatus = 'Paid' | 'Pending' | 'Refunded';

export interface OrderRecord {
  id: string;
  userId: string;
  items: CartItem[];
  total: number;
  address: string;
  latitude: number;
  longitude: number;
  status: OrderStatus;
  timestamp: number;
  paymentMethod?: string;
  paymentDetails?: string;
  paymentStatus?: PaymentStatus;
  transactionId?: string;
}

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface AppUser {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: 'User' | 'Admin';
  createdAt?: number;
  lastLogin?: string;
}

export interface ManagedUserRecord {
  id: string;
  name: string;
  email: string;
  role: 'User' | 'Admin';
  lastLogin: string;
}

export interface PaymentMethodRecord {
  id: string;
  type: 'Visa' | 'Mastercard' | 'RuPay' | 'Amex' | 'Card' | 'UPI' | 'Wallet' | 'NetBank';
  number: string;
  expiry: string;
  label?: string;
  holderName?: string;
}

export interface PlaceSuggestion {
  description: string;
  lat: number;
  lon: number;
}

export interface RouteResult {
  points: [number, number][];
  distance: number; // metres
  duration: number; // seconds
}

export type AppScreen =
  | 'splash'
  | 'login'
  | 'signup'
  | 'otp'
  | 'home'
  | 'admin';

export type HomeTab = 'home' | 'plans' | 'orders' | 'tracking' | 'cart' | 'profile';

export const DEFAULT_PRODUCTS: Product[] = [
  {
    id: 'cow-milk',
    title: 'Cow Milk',
    image: '/assets/images/cow_milk.png',
    price: '₹50',
    priceValue: 50,
    desc: 'Pure Cow Milk - 500ml',
    tag: 'Best Seller',
    category: 'Milk',
  },
  {
    id: 'buffalo-milk',
    title: 'Buffalo Milk',
    image: '/assets/images/buffalo_milk.png',
    price: '₹60',
    priceValue: 60,
    desc: 'Fresh Buffalo Milk - 500ml',
    tag: 'High Protein',
    category: 'Milk',
  },
  {
    id: 'organic-milk',
    title: 'Organic Milk',
    image: '/assets/images/organic_milk.png',
    price: '₹70',
    priceValue: 70,
    desc: 'Pure Organic Milk - 500ml',
    tag: 'Organic',
    category: 'Milk',
  },
  {
    id: 'paneer',
    title: 'Paneer',
    image: '/assets/images/paneer.png',
    price: '₹90',
    priceValue: 90,
    desc: 'Fresh Cottage Cheese - 200g',
    tag: 'Fresh',
    category: 'Paneer',
  },
];

export const ORDER_STATUS_SEQUENCE: OrderStatus[] = [
  'Placed',
  'Processing',
  'Picked Up',
  'On the Way',
  'Delivered',
];

/**
 * Formats an internal order ID into a crisp, unique display code (e.g. "ORD-7K2M9A")
 * without duplicating the "ORD-" prefix.
 */
export function formatOrderCode(orderId: string): string {
  const cleaned = orderId.replace(/^ord[-_]?/i, '').replace(/[^a-zA-Z0-9]/g, '');
  const suffix = (cleaned.length > 6 ? cleaned.slice(-6) : cleaned).toUpperCase();
  return `ORD-${suffix || '000001'}`;
}

export type SubscriptionFrequency =
  | 'daily'
  | 'alternate_days'
  | 'weekdays'
  | 'weekends'
  | 'custom_days';

export type SubscriptionBillingCycle = 'daily' | 'monthly' | 'annual';

export type DeliverySlot =
  | 'Morning (5:30 – 7:00 AM)'
  | 'Morning (7:00 – 8:30 AM)'
  | 'Evening (5:30 – 7:00 PM)';

export type SubscriptionStatus = 'Active' | 'Paused' | 'Cancelled';

export interface MilkSubscription {
  id: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  address: string;
  productId: string;
  productTitle: string;
  unitPrice: number;
  quantity: number;
  frequency: SubscriptionFrequency;
  /** Billing cycle chosen by the customer. */
  billingCycle?: SubscriptionBillingCycle;
  /** Selected days of week (0=Sun..6=Sat) when frequency is custom_days. */
  customDays?: number[];
  /** Optional per-weekday bottle override (0=Sun..6=Sat) for day-by-day plans. */
  dailyQuantities?: Record<number, number>;
  /** Discount percentage applied for monthly/annual cycles. */
  discountPercent?: number;
  /** Effective per-bottle price after cycle discount. */
  effectiveUnitPrice?: number;
  /** Precomputed total price for the selected billing cycle. */
  planTotal?: number;
  /** YYYY-MM-DD start date (also anchors alternate-day parity). */
  startDate: string;
  deliverySlot: DeliverySlot;
  status: SubscriptionStatus;
  /** Optional YYYY-MM-DD pause start/end dates (inclusive). */
  pausedFrom?: string;
  pausedUntil?: string;
  notes?: string;
  updatedAt: number;
}
