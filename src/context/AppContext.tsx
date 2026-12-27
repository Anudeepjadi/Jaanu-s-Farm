import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import type {
  AppUser,
  CartItem,
  Coordinates,
  OrderRecord,
} from '../types';
import {
  subscribeAuth,
  subscribeOrders,
  signOutUser,
} from '../services/dataService';
import {
  getCurrentPosition,
  getAddressFromLatLng,
} from '../services/locationService';
import {
  computeBill,
  generateTransactionId,
  type PaymentStatus,
} from '../utils/payment';

interface PendingSignup {
  name: string;
  email: string;
  phone: string;
  password: string;
}

interface ToastMessage {
  id: number;
  text: string;
  variant?: 'default' | 'success' | 'error';
}

interface AppContextValue {
  user: AppUser | null;
  setUser: (user: AppUser | null) => void;
  logout: () => Promise<void>;
  pendingSignup: PendingSignup | null;
  setPendingSignup: (data: PendingSignup | null) => void;
  // Cart (mirrors cart_provider.dart)
  cart: CartItem[];
  addToCart: (title: string, price: string, image: string) => void;
  updateQuantity: (index: number, delta: number) => void;
  removeFromCart: (index: number) => void;
  clearCart: () => void;
  itemTotal: number;
  deliveryFee: number;
  handlingCharge: number;
  grandTotal: number;
  totalCartItems: number;
  // Location (mirrors location_provider.dart)
  locationCoords: Coordinates | null;
  locationAddress: string;
  locationLoading: boolean;
  updateLocation: (coords: Coordinates) => Promise<void>;
  refreshCurrentLocation: () => Promise<void>;
  // Orders (mirrors orders_provider.dart)
  orders: OrderRecord[];
  ordersLoading: boolean;
  activeOrder: OrderRecord | null;
  // Payment state (mirrors payment_provider.dart)
  isProcessingPayment: boolean;
  processPayment: (
    amount: number,
    method: string
  ) => Promise<{ success: boolean; transactionId: string; status: PaymentStatus }>;
  // Toast notifications
  toast: ToastMessage | null;
  showToast: (text: string, variant?: 'default' | 'success' | 'error') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [pendingSignup, setPendingSignup] = useState<PendingSignup | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [locationCoords, setLocationCoords] = useState<Coordinates | null>(null);
  const [locationAddress, setLocationAddress] = useState<string>('Detecting location...');
  const [locationLoading, setLocationLoading] = useState<boolean>(true);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState<boolean>(true);
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback(
    (text: string, variant: 'default' | 'success' | 'error' = 'default') => {
      const id = Date.now();
      setToast({ id, text, variant });
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 2400);
    },
    []
  );

  // Subscribe to auth state
  useEffect(() => {
    const unsub = subscribeAuth((authUser) => {
      setUser(authUser);
    });
    return unsub;
  }, []);

  // Subscribe to current user's orders
  useEffect(() => {
    setOrdersLoading(true);
    if (!user || user.role === 'Admin') {
      setOrders([]);
      setOrdersLoading(false);
      return;
    }
    const unsub = subscribeOrders(user.uid, (list) => {
      setOrders(list);
      setOrdersLoading(false);
    });
    return unsub;
  }, [user]);

  const initLocation = useCallback(async () => {
    setLocationLoading(true);
    const pos = await getCurrentPosition();
    if (pos) {
      setLocationCoords(pos);
      const addr = await getAddressFromLatLng(pos.lat, pos.lng);
      setLocationAddress(addr);
    } else {
      setLocationAddress('Location unavailable. Please select manually.');
    }
    setLocationLoading(false);
  }, []);

  useEffect(() => {
    void initLocation();
  }, [initLocation]);

  const updateLocation = useCallback(async (coords: Coordinates) => {
    setLocationLoading(true);
    setLocationCoords(coords);
    setLocationAddress('Fetching address...');
    try {
      const addr = await getAddressFromLatLng(coords.lat, coords.lng);
      setLocationAddress(addr);
    } catch {
      setLocationAddress(`${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`);
    } finally {
      setLocationLoading(false);
    }
  }, []);

  const refreshCurrentLocation = useCallback(async () => {
    await initLocation();
  }, [initLocation]);

  // Cart actions
  const addToCart = useCallback((title: string, price: string, image: string) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.title === title);
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { title, price, image, quantity: 1 }];
    });
  }, []);

  const updateQuantity = useCallback((index: number, delta: number) => {
    setCart((prev) => {
      const next = [...prev];
      const item = next[index];
      if (!item) return prev;
      const newQty = item.quantity + delta;
      if (newQty > 0) {
        next[index] = { ...item, quantity: newQty };
      } else {
        next.splice(index, 1);
      }
      return next;
    });
  }, []);

  const removeFromCart = useCallback((index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const itemTotal = useMemo(() => {
    return cart.reduce((sum, item) => {
      const num = parseFloat(item.price.replace('₹', '').trim()) || 0;
      return sum + num * item.quantity;
    }, 0);
  }, [cart]);

  const bill = useMemo(() => computeBill(itemTotal), [itemTotal]);
  const deliveryFee = bill.deliveryFee;
  const handlingCharge = bill.handlingCharge;
  const grandTotal = bill.grandTotal;

  const totalCartItems = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  }, [cart]);

  const activeOrder = useMemo(() => {
    return (
      orders.find((o) => o.status !== 'Delivered' && o.status !== 'Cancelled') ??
      null
    );
  }, [orders]);

  const processPayment = useCallback(async (_amount: number, method: string) => {
    setIsProcessingPayment(true);
    try {
      const isCod = method === 'COD';
      await new Promise((resolve) => setTimeout(resolve, isCod ? 900 : 1400));
      const transactionId = generateTransactionId(method);
      const status: PaymentStatus = isCod ? 'Pending' : 'Paid';
      return { success: true, transactionId, status };
    } catch {
      return { success: false, transactionId: '', status: 'Pending' as PaymentStatus };
    } finally {
      setIsProcessingPayment(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOutUser();
    setUser(null);
    setCart([]);
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        logout,
        pendingSignup,
        setPendingSignup,
        cart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        itemTotal,
        deliveryFee,
        handlingCharge,
        grandTotal,
        totalCartItems,
        locationCoords,
        locationAddress,
        locationLoading,
        updateLocation,
        refreshCurrentLocation,
        orders,
        ordersLoading,
        activeOrder,
        isProcessingPayment,
        processPayment,
        toast,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
