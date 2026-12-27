import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
  type Auth,
} from 'firebase/auth';
import {
  getDatabase,
  ref,
  set,
  get,
  update,
  remove,
  push,
  onValue,
  serverTimestamp,
  type Database,
} from 'firebase/database';
import type {
  AppUser,
  CartItem,
  Coordinates,
  ManagedUserRecord,
  MilkSubscription,
  OrderRecord,
  OrderStatus,
  PaymentMethodRecord,
  PaymentStatus,
} from '../types';

// Optional Firebase initialization — reads from VITE_FIREBASE_* env vars.
// When unset, the app seamlessly runs with the localStorage + BroadcastChannel real-time store.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.databaseURL &&
    firebaseConfig.appId
);

let fbApp: FirebaseApp | null = null;
let fbAuth: Auth | null = null;
let fbDb: Database | null = null;

if (isFirebaseConfigured) {
  try {
    fbApp = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    fbAuth = getAuth(fbApp);
    fbDb = getDatabase(fbApp, firebaseConfig.databaseURL);
  } catch {
    fbApp = null;
    fbAuth = null;
    fbDb = null;
  }
}

// Local real-time store keys
const KEYS = {
  SESSION: 'jaanus_farm_session',
  USERS: 'jaanus_farm_users',
  ORDERS: 'jaanus_farm_orders',
  PARTNER_LOCATIONS: 'jaanus_farm_partner_locations',
  ADDRESSES: 'jaanus_farm_addresses',
  PAYMENT_METHODS: 'jaanus_farm_payment_methods',
  SUBSCRIPTIONS: 'jaanus_farm_subscriptions',
};

const DEFAULT_ADDRESSES = [
  'Plot - 1,RoadNo - 1, Vaishnavi nagar, suraram, Hyderabad - 500055',
];

const DEFAULT_PAYMENT_METHODS: PaymentMethodRecord[] = [
  { id: 'pm-visa-4582', type: 'Visa', number: '**** **** **** 4582', expiry: '09/29' },
  { id: 'pm-upi-jaanu', type: 'UPI', number: 'jaanu.farms@upi', expiry: '' },
];

const SEEDED_MANAGED_USERS: ManagedUserRecord[] = [
  {
    id: 'seed-ramesh',
    name: 'Ramesh Kumar',
    email: 'ramesh@example.com',
    role: 'User',
    lastLogin: '2 mins ago',
  },
  {
    id: 'seed-suresh',
    name: 'Suresh Singh',
    email: 'suresh@example.com',
    role: 'User',
    lastLogin: '1 hour ago',
  },
  {
    id: 'seed-admin',
    name: 'Admin User',
    email: 'admin@jaanu.farm',
    role: 'Admin',
    lastLogin: 'Just now',
  },
];

interface StoredLocalUser extends AppUser {
  passwordHash: string;
}

const listeners = new Map<string, Set<() => void>>();
const channel =
  typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('jaanus_farm_sync')
    : null;

function notifyKey(key: string) {
  listeners.get(key)?.forEach((cb) => cb());
  channel?.postMessage({ key });
}

if (channel) {
  channel.onmessage = (event) => {
    const key = event.data?.key;
    if (typeof key === 'string') {
      listeners.get(key)?.forEach((cb) => cb());
    }
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key) {
      listeners.get(event.key)?.forEach((cb) => cb());
    }
  });
}

function subscribeKey(key: string, cb: () => void): () => void {
  if (!listeners.has(key)) {
    listeners.set(key, new Set());
  }
  listeners.get(key)!.add(cb);
  return () => {
    listeners.get(key)?.delete(cb);
  };
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    notifyKey(key);
  } catch {
    // ignore quota errors
  }
}

async function hashSecret(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(`jaanus-farm-salt:${input}`);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return fallbackHash(input);
}

function fallbackHash(input: string): string {
  const bytes = new TextEncoder().encode(`jaanus-farm-salt:${input}`);
  let h1 = 0xdeadbeef ^ bytes.length;
  let h2 = 0x41c6ce57 ^ bytes.length;
  for (let i = 0; i < bytes.length; i += 1) {
    const ch = bytes[i];
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `h:${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function legacyBtoaHash(input: string): string | null {
  try {
    return `fb:${btoa(input)}`;
  } catch {
    return null;
  }
}

function generateId(prefix = 'ord'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}${rand}`;
}

// ─── Auth API ───────────────────────────────────────────────────────────────

export function getStoredSession(): AppUser | null {
  return readJson<AppUser | null>(KEYS.SESSION, null);
}

export function subscribeAuth(cb: (user: AppUser | null) => void): () => void {
  if (fbAuth) {
    return onAuthStateChanged(fbAuth, async (fbUser) => {
      if (!fbUser) {
        cb(getStoredSession()?.role === 'Admin' ? getStoredSession() : null);
        return;
      }
      const profile = await getUserProfile(fbUser.uid);
      cb({
        uid: fbUser.uid,
        name: profile?.name || fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
        email: profile?.email || fbUser.email || '',
        phone: profile?.phone,
        role: 'User',
      });
    });
  }
  cb(getStoredSession());
  return subscribeKey(KEYS.SESSION, () => cb(getStoredSession()));
}

export async function signUpUser(
  email: string,
  password: string,
  name: string,
  phone: string
): Promise<{ user?: AppUser; error?: string }> {
  const normalizedEmail = email.trim().toLowerCase();

  if (fbAuth && fbDb) {
    try {
      const cred = await createUserWithEmailAndPassword(fbAuth, normalizedEmail, password);
      const userData: AppUser = {
        uid: cred.user.uid,
        name: name.trim(),
        email: normalizedEmail,
        phone: phone.trim(),
        role: 'User',
        createdAt: Date.now(),
      };
      await set(ref(fbDb, `users/${cred.user.uid}`), {
        name: userData.name,
        email: userData.email,
        phone: userData.phone,
        createdAt: serverTimestamp(),
      });
      writeJson(KEYS.SESSION, userData);
      return { user: userData };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Registration failed.' };
    }
  }

  const users = readJson<StoredLocalUser[]>(KEYS.USERS, []);
  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return { error: 'An account with this email already exists.' };
  }
  const passwordHash = await hashSecret(password);
  const newUser: StoredLocalUser = {
    uid: generateId('usr'),
    name: name.trim(),
    email: normalizedEmail,
    phone: phone.trim(),
    role: 'User',
    createdAt: Date.now(),
    lastLogin: 'Just now',
    passwordHash,
  };
  writeJson(KEYS.USERS, [...users, newUser]);

  const { passwordHash: _omit, ...sessionUser } = newUser;
  writeJson(KEYS.SESSION, sessionUser);
  return { user: sessionUser };
}

export async function signInUser(
  email: string,
  password: string
): Promise<{ user?: AppUser; isAdmin?: boolean; error?: string }> {
  const trimmedEmail = email.trim();
  const trimmedPass = password.trim();

  // Preserve Admin login path from Flutter's login_screen.dart
  if (trimmedEmail.toLowerCase() === 'admin' && trimmedPass === 'admin123') {
    const adminUser: AppUser = {
      uid: 'admin-local',
      name: 'Admin User',
      email: 'admin@jaanu.farm',
      role: 'Admin',
      lastLogin: 'Just now',
    };
    writeJson(KEYS.SESSION, adminUser);
    return { user: adminUser, isAdmin: true };
  }

  if (!trimmedEmail.includes('@')) {
    return { error: 'Please enter a valid email address' };
  }

  const normalizedEmail = trimmedEmail.toLowerCase();

  if (fbAuth) {
    try {
      const cred = await signInWithEmailAndPassword(fbAuth, normalizedEmail, trimmedPass);
      const profile = await getUserProfile(cred.user.uid);
      const userData: AppUser = {
        uid: cred.user.uid,
        name: profile?.name || cred.user.displayName || normalizedEmail.split('@')[0],
        email: profile?.email || cred.user.email || normalizedEmail,
        phone: profile?.phone,
        role: 'User',
      };
      writeJson(KEYS.SESSION, userData);
      return { user: userData, isAdmin: false };
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password'
      ) {
        return { error: 'Invalid email or password.' };
      }
      if (code === 'auth/user-disabled') {
        return { error: 'This account has been disabled.' };
      }
      return { error: 'Login failed. Please try again.' };
    }
  }

  const users = readJson<StoredLocalUser[]>(KEYS.USERS, []);
  if (users.length === 0) {
    return {
      error: 'No account found. Please tap "Register Now" to create an account.',
    };
  }
  const passwordHash = await hashSecret(trimmedPass);
  const altHash = fallbackHash(trimmedPass);
  const legacyHash = legacyBtoaHash(trimmedPass);
  const existing = users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!existing) {
    return {
      error:
        'Account not found on this device. Tap "Register Now" to create one.',
    };
  }
  const matches =
    existing.passwordHash === passwordHash ||
    existing.passwordHash === altHash ||
    (legacyHash !== null && existing.passwordHash === legacyHash);
  if (!matches) {
    return { error: 'Incorrect password. Please try again.' };
  }

  existing.lastLogin = 'Just now';
  writeJson(KEYS.USERS, users);
  const { passwordHash: _omit, ...sessionUser } = existing;
  writeJson(KEYS.SESSION, sessionUser);
  return { user: sessionUser, isAdmin: false };
}

export async function signOutUser(): Promise<void> {
  if (fbAuth) {
    try {
      await fbSignOut(fbAuth);
    } catch {
      // continue clearing local session
    }
  }
  localStorage.removeItem(KEYS.SESSION);
  notifyKey(KEYS.SESSION);
}

export async function getUserProfile(uid: string): Promise<Partial<AppUser> | null> {
  if (fbDb) {
    try {
      const snap = await get(ref(fbDb, `users/${uid}`));
      if (snap.exists()) {
        return snap.val() as Partial<AppUser>;
      }
    } catch {
      return null;
    }
  }
  const users = readJson<StoredLocalUser[]>(KEYS.USERS, []);
  const found = users.find((u) => u.uid === uid);
  if (!found) return null;
  const { passwordHash: _omit, ...profile } = found;
  return profile;
}

export function getManagedUsers(): ManagedUserRecord[] {
  const registered = readJson<StoredLocalUser[]>(KEYS.USERS, []).map((u) => ({
    id: u.uid,
    name: u.name,
    email: u.email,
    role: u.role,
    lastLogin: u.lastLogin || 'Recently',
  }));
  const seen = new Set(registered.map((u) => u.email.toLowerCase()));
  const merged = [
    ...registered,
    ...SEEDED_MANAGED_USERS.filter((u) => !seen.has(u.email.toLowerCase())),
  ];
  return merged;
}

// ─── Orders API ─────────────────────────────────────────────────────────────

export async function saveOrder(
  userId: string,
  items: CartItem[],
  total: number,
  address: string,
  coords?: Coordinates | null,
  paymentMethod?: string,
  paymentMeta?: {
    paymentDetails?: string;
    paymentStatus?: PaymentStatus;
    transactionId?: string;
  }
): Promise<string> {
  const lat = coords?.lat ?? 17.385;
  const lng = coords?.lng ?? 78.4867;
  const resolvedMethod = paymentMethod || 'UPI';
  const resolvedStatus: PaymentStatus =
    paymentMeta?.paymentStatus ?? (resolvedMethod === 'COD' ? 'Pending' : 'Paid');
  const resolvedDetails = paymentMeta?.paymentDetails ?? '';
  const resolvedTxnId = paymentMeta?.transactionId ?? '';

  if (fbDb) {
    try {
      const ordersRef = ref(fbDb, 'orders');
      const newOrderRef = push(ordersRef);
      const orderId = newOrderRef.key || generateId('ord');
      await set(newOrderRef, {
        userId,
        items,
        total,
        address,
        latitude: lat,
        longitude: lng,
        status: 'Placed',
        paymentMethod: resolvedMethod,
        paymentDetails: resolvedDetails,
        paymentStatus: resolvedStatus,
        transactionId: resolvedTxnId,
        timestamp: serverTimestamp(),
      });
      return orderId;
    } catch {
      // fall through to local save
    }
  }

  const orderId = generateId('ord');
  const orders = readJson<OrderRecord[]>(KEYS.ORDERS, []);
  const newOrder: OrderRecord = {
    id: orderId,
    userId,
    items,
    total,
    address,
    latitude: lat,
    longitude: lng,
    status: 'Placed',
    timestamp: Date.now(),
    paymentMethod: resolvedMethod,
    paymentDetails: resolvedDetails,
    paymentStatus: resolvedStatus,
    transactionId: resolvedTxnId,
  };
  writeJson(KEYS.ORDERS, [newOrder, ...orders]);
  return orderId;
}

export function subscribeOrders(
  userId: string | null,
  cb: (orders: OrderRecord[]) => void
): () => void {
  if (!userId) {
    cb([]);
    return () => {};
  }

  if (fbDb) {
    const ordersRef = ref(fbDb, 'orders');
    return onValue(ordersRef, (snapshot) => {
      const data = snapshot.val();
      if (!data || typeof data !== 'object') {
        cb([]);
        return;
      }
      const list: OrderRecord[] = Object.entries(data)
        .map(([id, value]) => {
          const v = value as Record<string, unknown>;
          return {
            id,
            userId: String(v.userId || ''),
            items: Array.isArray(v.items) ? (v.items as CartItem[]) : [],
            total: Number(v.total) || 0,
            address: String(v.address || ''),
            latitude: Number(v.latitude) || 17.385,
            longitude: Number(v.longitude) || 78.4867,
            status: (v.status as OrderStatus) || 'Placed',
            timestamp: typeof v.timestamp === 'number' ? v.timestamp : Date.now(),
            paymentMethod: v.paymentMethod ? String(v.paymentMethod) : undefined,
            paymentDetails: v.paymentDetails ? String(v.paymentDetails) : undefined,
            paymentStatus: (v.paymentStatus as PaymentStatus) || undefined,
            transactionId: v.transactionId ? String(v.transactionId) : undefined,
          };
        })
        .filter((o) => o.userId === userId)
        .sort((a, b) => b.timestamp - a.timestamp);
      cb(list);
    });
  }

  const emit = () => {
    const orders = readJson<OrderRecord[]>(KEYS.ORDERS, []);
    cb(
      orders
        .filter((o) => o.userId === userId)
        .sort((a, b) => b.timestamp - a.timestamp)
    );
  };
  emit();
  return subscribeKey(KEYS.ORDERS, emit);
}

export function subscribeAllOrders(cb: (orders: OrderRecord[]) => void): () => void {
  if (fbDb) {
    const ordersRef = ref(fbDb, 'orders');
    return onValue(ordersRef, (snapshot) => {
      const data = snapshot.val();
      if (!data || typeof data !== 'object') {
        cb([]);
        return;
      }
      const list: OrderRecord[] = Object.entries(data)
        .map(([id, value]) => {
          const v = value as Record<string, unknown>;
          return {
            id,
            userId: String(v.userId || ''),
            items: Array.isArray(v.items) ? (v.items as CartItem[]) : [],
            total: Number(v.total) || 0,
            address: String(v.address || ''),
            latitude: Number(v.latitude) || 17.385,
            longitude: Number(v.longitude) || 78.4867,
            status: (v.status as OrderStatus) || 'Placed',
            timestamp: typeof v.timestamp === 'number' ? v.timestamp : Date.now(),
            paymentMethod: v.paymentMethod ? String(v.paymentMethod) : undefined,
            paymentDetails: v.paymentDetails ? String(v.paymentDetails) : undefined,
            paymentStatus: (v.paymentStatus as PaymentStatus) || undefined,
            transactionId: v.transactionId ? String(v.transactionId) : undefined,
          };
        })
        .sort((a, b) => b.timestamp - a.timestamp);
      cb(list);
    });
  }

  const emit = () => {
    const orders = readJson<OrderRecord[]>(KEYS.ORDERS, []);
    cb([...orders].sort((a, b) => b.timestamp - a.timestamp));
  };
  emit();
  return subscribeKey(KEYS.ORDERS, emit);
}

export function subscribeOrder(
  orderId: string,
  cb: (order: OrderRecord | null) => void
): () => void {
  if (fbDb) {
    return onValue(ref(fbDb, `orders/${orderId}`), (snapshot) => {
      const v = snapshot.val() as Record<string, unknown> | null;
      if (!v) {
        cb(null);
        return;
      }
      cb({
        id: orderId,
        userId: String(v.userId || ''),
        items: Array.isArray(v.items) ? (v.items as CartItem[]) : [],
        total: Number(v.total) || 0,
        address: String(v.address || ''),
        latitude: Number(v.latitude) || 17.385,
        longitude: Number(v.longitude) || 78.4867,
        status: (v.status as OrderStatus) || 'Placed',
        timestamp: typeof v.timestamp === 'number' ? v.timestamp : Date.now(),
        paymentMethod: v.paymentMethod ? String(v.paymentMethod) : undefined,
        paymentDetails: v.paymentDetails ? String(v.paymentDetails) : undefined,
        paymentStatus: (v.paymentStatus as PaymentStatus) || undefined,
        transactionId: v.transactionId ? String(v.transactionId) : undefined,
      });
    });
  }

  const emit = () => {
    const orders = readJson<OrderRecord[]>(KEYS.ORDERS, []);
    cb(orders.find((o) => o.id === orderId) ?? null);
  };
  emit();
  return subscribeKey(KEYS.ORDERS, emit);
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus
): Promise<void> {
  if (fbDb) {
    try {
      const updates: Record<string, unknown> = { status };
      if (status === 'Delivered') {
        const snap = await get(ref(fbDb, `orders/${orderId}`));
        if (snap.exists() && snap.val()?.paymentStatus === 'Pending') {
          updates.paymentStatus = 'Paid';
        }
      } else if (status === 'Cancelled') {
        const snap = await get(ref(fbDb, `orders/${orderId}`));
        if (snap.exists() && snap.val()?.paymentStatus === 'Paid') {
          updates.paymentStatus = 'Refunded';
        }
      }
      await update(ref(fbDb, `orders/${orderId}`), updates);
      return;
    } catch {
      // fallback to local update
    }
  }
  const orders = readJson<OrderRecord[]>(KEYS.ORDERS, []);
  const next = orders.map((o) => {
    if (o.id !== orderId) return o;
    let paymentStatus = o.paymentStatus;
    if (status === 'Cancelled' && o.paymentStatus === 'Paid') {
      paymentStatus = 'Refunded';
    } else if (status === 'Delivered' && o.paymentStatus === 'Pending') {
      paymentStatus = 'Paid';
    }
    return { ...o, status, paymentStatus };
  });
  writeJson(KEYS.ORDERS, next);
}

export async function updateOrderPaymentStatus(
  orderId: string,
  paymentStatus: PaymentStatus
): Promise<void> {
  if (fbDb) {
    try {
      await update(ref(fbDb, `orders/${orderId}`), { paymentStatus });
      return;
    } catch {
      // fallback
    }
  }
  const orders = readJson<OrderRecord[]>(KEYS.ORDERS, []);
  const next = orders.map((o) => (o.id === orderId ? { ...o, paymentStatus } : o));
  writeJson(KEYS.ORDERS, next);
}

// ─── Delivery Partner GPS Tracking API ──────────────────────────────────────

export async function updateDeliveryPartnerLocation(
  orderId: string,
  coords: Coordinates
): Promise<void> {
  if (fbDb) {
    try {
      await update(ref(fbDb, `deliveries/${orderId}`), {
        partnerLocation: {
          lat: coords.lat,
          lng: coords.lng,
          updatedAt: serverTimestamp(),
        },
        partnerId: fbAuth?.currentUser?.uid ?? 'admin-local',
      });
      return;
    } catch {
      // fallback
    }
  }
  const locations = readJson<Record<string, Coordinates>>(KEYS.PARTNER_LOCATIONS, {});
  locations[orderId] = coords;
  writeJson(KEYS.PARTNER_LOCATIONS, locations);
}

export async function clearDeliveryPartnerLocation(orderId: string): Promise<void> {
  if (fbDb) {
    try {
      await remove(ref(fbDb, `deliveries/${orderId}/partnerLocation`));
      return;
    } catch {
      // fallback
    }
  }
  const locations = readJson<Record<string, Coordinates>>(KEYS.PARTNER_LOCATIONS, {});
  delete locations[orderId];
  writeJson(KEYS.PARTNER_LOCATIONS, locations);
}

export function subscribeDeliveryPartnerLocation(
  orderId: string,
  cb: (coords: Coordinates | null) => void
): () => void {
  if (fbDb) {
    return onValue(ref(fbDb, `deliveries/${orderId}/partnerLocation`), (snapshot) => {
      const data = snapshot.val() as { lat?: number; lng?: number } | null;
      if (data && typeof data.lat === 'number' && typeof data.lng === 'number') {
        cb({ lat: data.lat, lng: data.lng });
      } else {
        cb(null);
      }
    });
  }

  const emit = () => {
    const locations = readJson<Record<string, Coordinates>>(KEYS.PARTNER_LOCATIONS, {});
    cb(locations[orderId] ?? null);
  };
  emit();
  return subscribeKey(KEYS.PARTNER_LOCATIONS, emit);
}

// ─── Saved Addresses & Payment Methods ──────────────────────────────────────

export function getSavedAddresses(): string[] {
  return readJson<string[]>(KEYS.ADDRESSES, DEFAULT_ADDRESSES);
}

export function saveAddresses(addresses: string[]): void {
  writeJson(KEYS.ADDRESSES, addresses);
}

export function getSavedPaymentMethods(): PaymentMethodRecord[] {
  return readJson<PaymentMethodRecord[]>(KEYS.PAYMENT_METHODS, DEFAULT_PAYMENT_METHODS);
}

export function savePaymentMethods(methods: PaymentMethodRecord[]): void {
  writeJson(KEYS.PAYMENT_METHODS, methods);
}

export function subscribePaymentMethods(
  cb: (methods: PaymentMethodRecord[]) => void
): () => void {
  cb(getSavedPaymentMethods());
  return subscribeKey(KEYS.PAYMENT_METHODS, () => cb(getSavedPaymentMethods()));
}

export function addSavedPaymentMethod(record: PaymentMethodRecord): void {
  const existing = getSavedPaymentMethods();
  const isDuplicate = existing.some(
    (m) =>
      m.type === record.type &&
      m.number.trim().toLowerCase() === record.number.trim().toLowerCase()
  );
  if (isDuplicate) return;
  savePaymentMethods([record, ...existing]);
}

// ─── Recurring Milk Subscriptions API ───────────────────────────────────────

function getLocalIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getSeededSubscriptions(): MilkSubscription[] {
  const now = Date.now();
  return [
    {
      id: 'sub-ramesh-cow',
      customerName: 'Ramesh Kumar',
      customerEmail: 'ramesh@example.com',
      phone: '+91 98480 11223',
      address: 'Plot 12, Road 1, Vaishnavi Nagar, Suraram, Hyderabad',
      productId: 'cow-milk',
      productTitle: 'Cow Milk',
      unitPrice: 50,
      quantity: 2,
      frequency: 'alternate_days',
      startDate: getLocalIsoDate(0),
      deliverySlot: 'Morning (5:30 – 7:00 AM)',
      status: 'Active',
      notes: 'Ring bell once and leave in insulated bag near gate.',
      updatedAt: now,
    },
    {
      id: 'sub-anitha-buffalo',
      customerName: 'Anitha Reddy',
      customerEmail: 'anitha.reddy@example.com',
      phone: '+91 90001 44556',
      address: 'Flat 304, Sai Krupa Residency, Kukatpally, Hyderabad',
      productId: 'buffalo-milk',
      productTitle: 'Buffalo Milk',
      unitPrice: 60,
      quantity: 1,
      frequency: 'alternate_days',
      startDate: getLocalIsoDate(1),
      deliverySlot: 'Morning (7:00 – 8:30 AM)',
      status: 'Active',
      notes: 'Prefers chilled glass bottle handover at door.',
      updatedAt: now,
    },
    {
      id: 'sub-suresh-organic',
      customerName: 'Suresh Singh',
      customerEmail: 'suresh@example.com',
      phone: '+91 99890 33445',
      address: 'Villa 9, Green Meadows, Hitech City, Hyderabad',
      productId: 'organic-milk',
      productTitle: 'Organic Milk',
      unitPrice: 70,
      quantity: 2,
      frequency: 'daily',
      startDate: getLocalIsoDate(-14),
      deliverySlot: 'Morning (5:30 – 7:00 AM)',
      status: 'Active',
      updatedAt: now,
    },
    {
      id: 'sub-lakshmi-cow',
      customerName: 'Lakshmi Devi',
      customerEmail: 'lakshmi.d@example.com',
      phone: '+91 97011 77889',
      address: 'H.No 4-2-18, Bowenpally, Secunderabad',
      productId: 'cow-milk',
      productTitle: 'Cow Milk',
      unitPrice: 50,
      quantity: 1,
      frequency: 'weekdays',
      startDate: getLocalIsoDate(-10),
      deliverySlot: 'Evening (5:30 – 7:00 PM)',
      status: 'Active',
      updatedAt: now,
    },
    {
      id: 'sub-priya-buffalo',
      customerName: 'Priya Nair',
      customerEmail: 'priya.nair@example.com',
      phone: '+91 98660 22990',
      address: 'Flat 502, Pearl Towers, Madhapur, Hyderabad',
      productId: 'buffalo-milk',
      productTitle: 'Buffalo Milk',
      unitPrice: 60,
      quantity: 2,
      frequency: 'daily',
      startDate: getLocalIsoDate(-20),
      deliverySlot: 'Morning (7:00 – 8:30 AM)',
      status: 'Paused',
      pausedFrom: getLocalIsoDate(0),
      pausedUntil: getLocalIsoDate(4),
      notes: 'Out of station for family function.',
      updatedAt: now,
    },
  ];
}

function readLocalSubscriptions(): MilkSubscription[] {
  const existing = readJson<MilkSubscription[] | null>(KEYS.SUBSCRIPTIONS, null);
  if (Array.isArray(existing)) return existing;
  const seeded = getSeededSubscriptions();
  writeJson(KEYS.SUBSCRIPTIONS, seeded);
  return seeded;
}

export function subscribeAllSubscriptions(
  cb: (subscriptions: MilkSubscription[]) => void
): () => void {
  if (fbDb) {
    const subsRef = ref(fbDb, 'subscriptions');
    return onValue(subsRef, (snapshot) => {
      const data = snapshot.val();
      if (!data || typeof data !== 'object') {
        cb(readLocalSubscriptions());
        return;
      }
      const list: MilkSubscription[] = Object.entries(data)
        .map(([id, value]) => ({
          ...(value as MilkSubscription),
          id,
        }))
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      cb(list);
    });
  }

  const emit = () => {
    const list = readLocalSubscriptions();
    cb([...list].sort((a, b) => a.customerName.localeCompare(b.customerName)));
  };
  emit();
  return subscribeKey(KEYS.SUBSCRIPTIONS, emit);
}

export async function updateSubscription(
  subscriptionId: string,
  patch: Partial<Omit<MilkSubscription, 'id'>>
): Promise<void> {
  const updatedPatch = {
    ...patch,
    updatedAt: Date.now(),
  };

  if (fbDb) {
    try {
      await update(ref(fbDb, `subscriptions/${subscriptionId}`), updatedPatch);
      return;
    } catch {
      // fallback to local store
    }
  }

  const list = readLocalSubscriptions();
  const next = list.map((sub) =>
    sub.id === subscriptionId ? { ...sub, ...updatedPatch } : sub
  );
  writeJson(KEYS.SUBSCRIPTIONS, next);
}

export async function createSubscription(
  input: Omit<MilkSubscription, 'id' | 'updatedAt'>
): Promise<MilkSubscription> {
  const id = generateId('sub');
  const record: MilkSubscription = {
    ...input,
    id,
    updatedAt: Date.now(),
  };

  if (fbDb) {
    try {
      await set(ref(fbDb, `subscriptions/${id}`), record);
      return record;
    } catch {
      // fallback to local store
    }
  }

  const list = readLocalSubscriptions();
  writeJson(KEYS.SUBSCRIPTIONS, [record, ...list]);
  return record;
}

export function subscribeUserSubscriptions(
  userEmail: string | undefined,
  cb: (subscriptions: MilkSubscription[]) => void
): () => void {
  const normalized = (userEmail || '').trim().toLowerCase();
  return subscribeAllSubscriptions((all) => {
    if (!normalized) {
      cb([]);
      return;
    }
    cb(
      all
        .filter((s) => s.customerEmail.trim().toLowerCase() === normalized)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    );
  });
}
