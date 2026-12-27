export type PaymentStatus = 'Paid' | 'Pending' | 'Refunded';

export type PaymentCategory = 'UPI' | 'Card' | 'NetBank' | 'Wallet' | 'COD';

export type CardBrand = 'Visa' | 'Mastercard' | 'RuPay' | 'Amex' | 'Card';

export interface UpiAppOption {
  id: string;
  name: string;
  handle: string;
  color: string;
  bg: string;
}

export const UPI_APPS: UpiAppOption[] = [
  { id: 'gpay', name: 'Google Pay', handle: '@okaxis', color: '#1A73E8', bg: '#EBF3FE' },
  { id: 'phonepe', name: 'PhonePe', handle: '@ybl', color: '#5F259F', bg: '#F2ECF9' },
  { id: 'paytm', name: 'Paytm UPI', handle: '@paytm', color: '#0082C3', bg: '#E6F5FC' },
  { id: 'bhim', name: 'BHIM UPI', handle: '@upi', color: '#13361C', bg: '#ECF4EE' },
];

export interface BankOption {
  code: string;
  name: string;
  shortName: string;
}

export const NET_BANKING_BANKS: BankOption[] = [
  { code: 'SBIN', name: 'State Bank of India', shortName: 'SBI' },
  { code: 'HDFC', name: 'HDFC Bank', shortName: 'HDFC' },
  { code: 'ICIC', name: 'ICICI Bank', shortName: 'ICICI' },
  { code: 'UTIB', name: 'Axis Bank', shortName: 'Axis' },
  { code: 'KKBK', name: 'Kotak Mahindra Bank', shortName: 'Kotak' },
  { code: 'PUNB', name: 'Punjab National Bank', shortName: 'PNB' },
];

export interface WalletOption {
  id: string;
  name: string;
  subtitle: string;
}

export const WALLET_OPTIONS: WalletOption[] = [
  { id: 'paytm-wallet', name: 'Paytm Wallet', subtitle: 'Instant checkout' },
  { id: 'phonepe-wallet', name: 'PhonePe Wallet', subtitle: 'UPI-linked wallet' },
  { id: 'amazon-pay', name: 'Amazon Pay', subtitle: 'One-tap balance pay' },
  { id: 'mobikwik', name: 'MobiKwik', subtitle: 'Quick wallet transfer' },
];

export const COD_CHANGE_OPTIONS = [
  'Exact cash ready',
  'Change for ₹500',
  'Change for ₹2000',
];

export const MERCHANT_UPI_ID = 'jaanu.farms@upi';
export const MERCHANT_NAME = "Jaanu's Farm";

export function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

export function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function maskCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  const last4 = digits.slice(-4).padStart(4, '*');
  return `**** **** **** ${last4}`;
}

export function detectCardBrand(raw: string): CardBrand {
  const digits = raw.replace(/\D/g, '');
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^(60|65|81|82|508)/.test(digits)) return 'RuPay';
  if (/^3[47]/.test(digits)) return 'Amex';
  return 'Card';
}

export function passesLuhnCheck(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

export function isValidCardNumber(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 16 && digits.length !== 15) return false;
  // Allow valid Luhn numbers plus standard 16-digit test pattern starting with 4111 / 5500
  return passesLuhnCheck(digits);
}

export function isValidExpiry(raw: string, now = new Date()): boolean {
  const match = /^(\d{2})\/(\d{2})$/.exec(raw.trim());
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return false;
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return year > currentYear || (year === currentYear && month >= currentMonth);
}

export function isValidCvv(raw: string, brand: CardBrand = 'Card'): boolean {
  const digits = raw.replace(/\D/g, '');
  if (brand === 'Amex') return digits.length === 4;
  return digits.length === 3 || digits.length === 4;
}

export function isValidUpiId(raw: string): boolean {
  const trimmed = raw.trim();
  return /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}$/.test(trimmed);
}

export function buildUpiPaymentUri(
  amount: number,
  note = "Jaanu's Farm Order",
  upiId = MERCHANT_UPI_ID
): string {
  const params = new URLSearchParams({
    pa: upiId,
    pn: MERCHANT_NAME,
    am: amount.toFixed(2),
    cu: 'INR',
    tn: note,
  });
  return `upi://pay?${params.toString()}`;
}

export function generateTransactionId(method: string, seedTime = Date.now()): string {
  const prefix = method.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3) || 'PAY';
  const timePart = seedTime.toString(36).toUpperCase().slice(-5);
  const randPart = Math.random().toString(36).toUpperCase().slice(2, 6);
  return `TXN-${prefix}-${timePart}${randPart}`;
}

export function computeBill(
  itemTotal: number,
  discount = 0
): { itemTotal: number; deliveryFee: number; handlingCharge: number; discount: number; grandTotal: number } {
  if (itemTotal <= 0) {
    return { itemTotal: 0, deliveryFee: 0, handlingCharge: 0, discount: 0, grandTotal: 0 };
  }
  const deliveryFee = itemTotal >= 299 ? 0 : 15;
  const handlingCharge = 2;
  const clampedDiscount = Math.max(0, Math.min(discount, itemTotal));
  const grandTotal = Math.max(0, itemTotal + deliveryFee + handlingCharge - clampedDiscount);
  return {
    itemTotal,
    deliveryFee,
    handlingCharge,
    discount: clampedDiscount,
    grandTotal,
  };
}
