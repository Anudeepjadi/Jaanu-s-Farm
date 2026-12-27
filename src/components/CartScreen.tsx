import React, { useEffect, useRef, useState } from 'react';
import {
  MapPin,
  ShieldCheck,
  Minus,
  Plus,
  Smartphone,
  CreditCard,
  Landmark,
  Wallet,
  Banknote,
  ChevronRight,
  Lock,
  Check,
  QrCode,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  saveOrder,
  subscribePaymentMethods,
  addSavedPaymentMethod,
} from '../services/dataService';
import {
  formatOrderCode,
  type PaymentMethodRecord,
  type PaymentStatus,
} from '../types';
import {
  UPI_APPS,
  NET_BANKING_BANKS,
  WALLET_OPTIONS,
  COD_CHANGE_OPTIONS,
  MERCHANT_UPI_ID,
  formatCardNumber,
  formatExpiry,
  maskCardNumber,
  detectCardBrand,
  isValidCardNumber,
  isValidExpiry,
  isValidCvv,
  isValidUpiId,
} from '../utils/payment';
import { BrandLogo } from './BrandLogo';
import { MilkAnimation } from './MilkAnimation';
import { UpiQrCode } from './UpiQrCode';

interface CartScreenProps {
  onChangeAddress: () => void;
  onOrderPlaced: (orderId: string) => void;
}

type PaymentMode = 'saved' | 'UPI' | 'Card' | 'NetBank' | 'Wallet' | 'COD';

const PAYMENT_OPTIONS: Array<{
  value: Exclude<PaymentMode, 'saved'>;
  label: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    value: 'UPI',
    label: 'UPI / QR Code',
    subtitle: 'GPay, PhonePe, Paytm, BHIM',
    icon: Smartphone,
  },
  {
    value: 'Card',
    label: 'Credit / Debit Card',
    subtitle: 'Visa, Mastercard, RuPay, Amex',
    icon: CreditCard,
  },
  {
    value: 'NetBank',
    label: 'Net Banking',
    subtitle: 'SBI, HDFC, ICICI, Axis & more',
    icon: Landmark,
  },
  {
    value: 'Wallet',
    label: 'Wallets',
    subtitle: 'Paytm, PhonePe, Amazon Pay',
    icon: Wallet,
  },
  {
    value: 'COD',
    label: 'Cash on Delivery',
    subtitle: 'Pay when fresh milk arrives',
    icon: Banknote,
  },
];

export const CartScreen: React.FC<CartScreenProps> = ({
  onChangeAddress,
  onOrderPlaced,
}) => {
  const {
    user,
    cart,
    itemTotal,
    deliveryFee,
    handlingCharge,
    grandTotal,
    updateQuantity,
    clearCart,
    locationAddress,
    locationCoords,
    isProcessingPayment,
    processPayment,
    showToast,
  } = useApp();

  const [savedMethods, setSavedMethods] = useState<PaymentMethodRecord[]>([]);
  const [selectedMode, setSelectedMode] = useState<PaymentMode>('UPI');
  const [selectedSavedId, setSelectedSavedId] = useState<string | null>(null);

  // UPI state
  const [upiSubMode, setUpiSubMode] = useState<'app' | 'qr'>('app');
  const [selectedUpiApp, setSelectedUpiApp] = useState<string>(UPI_APPS[0].id);
  const [upiId, setUpiId] = useState<string>('');
  const [saveUpi, setSaveUpi] = useState<boolean>(true);

  // Card state
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [saveCard, setSaveCard] = useState(true);

  // Net banking, Wallet & COD state
  const [selectedBank, setSelectedBank] = useState(NET_BANKING_BANKS[0].code);
  const [selectedWallet, setSelectedWallet] = useState(WALLET_OPTIONS[0].id);
  const [codChange, setCodChange] = useState(COD_CHANGE_OPTIONS[0]);

  const [formError, setFormError] = useState<string | null>(null);

  // Confirmation modal state
  const [receipt, setReceipt] = useState<{
    orderId: string;
    total: number;
    method: string;
    details: string;
    status: PaymentStatus;
    transactionId: string;
  } | null>(null);

  const submittingRef = useRef(false);
  const billRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const unsub = subscribePaymentMethods(setSavedMethods);
    return unsub;
  }, []);

  const cardBrand = detectCardBrand(cardNumber);
  const freeDeliveryRemaining = Math.max(0, 299 - itemTotal);

  const validateAndDescribePayment = (): {
    ok: boolean;
    method: string;
    details: string;
    error?: string;
    onSave?: () => void;
  } => {
    if (selectedMode === 'saved') {
      const saved = savedMethods.find((m) => m.id === selectedSavedId);
      if (!saved) {
        return {
          ok: false,
          method: 'Saved',
          details: '',
          error: 'Please select a saved payment method.',
        };
      }
      return {
        ok: true,
        method: saved.type === 'UPI' ? 'UPI' : saved.type === 'Wallet' ? 'Wallet' : saved.type === 'NetBank' ? 'NetBank' : 'Card',
        details: `${saved.type} · ${saved.number}`,
      };
    }

    if (selectedMode === 'UPI') {
      if (upiSubMode === 'qr') {
        return {
          ok: true,
          method: 'UPI',
          details: `UPI QR (${MERCHANT_UPI_ID})`,
        };
      }
      const trimmedUpi = upiId.trim();
      const chosenApp = UPI_APPS.find((a) => a.id === selectedUpiApp) ?? UPI_APPS[0];
      if (trimmedUpi) {
        if (!isValidUpiId(trimmedUpi)) {
          return {
            ok: false,
            method: 'UPI',
            details: '',
            error: 'Please enter a valid UPI ID (e.g. name@okaxis).',
          };
        }
        return {
          ok: true,
          method: 'UPI',
          details: `${chosenApp.name} · ${trimmedUpi}`,
          onSave: saveUpi
            ? () =>
                addSavedPaymentMethod({
                  id: `pm-upi-${Date.now()}`,
                  type: 'UPI',
                  number: trimmedUpi,
                  expiry: '',
                  label: chosenApp.name,
                })
            : undefined,
        };
      }
      return {
        ok: true,
        method: 'UPI',
        details: `${chosenApp.name} (${chosenApp.handle})`,
      };
    }

    if (selectedMode === 'Card') {
      if (!isValidCardNumber(cardNumber)) {
        return {
          ok: false,
          method: 'Card',
          details: '',
          error: 'Enter a valid 15–16 digit card number.',
        };
      }
      if (!cardHolder.trim()) {
        return {
          ok: false,
          method: 'Card',
          details: '',
          error: 'Enter the cardholder name.',
        };
      }
      if (!isValidExpiry(cardExpiry)) {
        return {
          ok: false,
          method: 'Card',
          details: '',
          error: 'Enter a valid future expiry date (MM/YY).',
        };
      }
      if (!isValidCvv(cardCvv, cardBrand)) {
        return {
          ok: false,
          method: 'Card',
          details: '',
          error: cardBrand === 'Amex' ? 'Enter a 4-digit Amex CVV.' : 'Enter a valid 3-digit CVV.',
        };
      }
      const masked = maskCardNumber(cardNumber);
      return {
        ok: true,
        method: 'Card',
        details: `${cardBrand} · ${masked}`,
        onSave: saveCard
          ? () =>
              addSavedPaymentMethod({
                id: `pm-card-${Date.now()}`,
                type: cardBrand,
                number: masked,
                expiry: cardExpiry.trim(),
                holderName: cardHolder.trim(),
              })
          : undefined,
      };
    }

    if (selectedMode === 'NetBank') {
      const bank =
        NET_BANKING_BANKS.find((b) => b.code === selectedBank) ??
        NET_BANKING_BANKS[0];
      return {
        ok: true,
        method: 'NetBank',
        details: bank.name,
      };
    }

    if (selectedMode === 'Wallet') {
      const wallet =
        WALLET_OPTIONS.find((w) => w.id === selectedWallet) ?? WALLET_OPTIONS[0];
      return {
        ok: true,
        method: 'Wallet',
        details: wallet.name,
      };
    }

    return {
      ok: true,
      method: 'COD',
      details: codChange,
    };
  };

  const handleConfirmOrder = async () => {
    if (cart.length === 0 || isProcessingPayment || submittingRef.current) return;
    setFormError(null);

    const validated = validateAndDescribePayment();
    if (!validated.ok) {
      setFormError(validated.error || 'Please check your payment details.');
      showToast(validated.error || 'Invalid payment details', 'error');
      return;
    }

    submittingRef.current = true;
    try {
      const result = await processPayment(grandTotal, validated.method);
      if (!result.success) {
        showToast('Payment failed. Please try again.', 'error');
        submittingRef.current = false;
        return;
      }

      validated.onSave?.();

      const totalSnapshot = grandTotal;
      const itemsSnapshot = [...cart];

      const orderId = await saveOrder(
        user?.uid || 'guest',
        itemsSnapshot,
        totalSnapshot,
        locationAddress,
        locationCoords,
        validated.method,
        {
          paymentDetails: validated.details,
          paymentStatus: result.status,
          transactionId: result.transactionId,
        }
      );

      setReceipt({
        orderId,
        total: totalSnapshot,
        method: validated.method,
        details: validated.details,
        status: result.status,
        transactionId: result.transactionId,
      });
      clearCart();
    } catch {
      showToast('Unable to place order. Please try again.', 'error');
      submittingRef.current = false;
    }
  };

  const handleTrackNow = () => {
    const id = receipt?.orderId || '';
    setReceipt(null);
    submittingRef.current = false;
    onOrderPlaced(id);
  };

  const scrollToBill = () => {
    billRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const ctaLabel =
    selectedMode === 'COD'
      ? `Place Order · ₹${grandTotal}`
      : `Pay ₹${grandTotal}`;

  return (
    <div className="min-h-full bg-[#FAF6EC] pb-36 md:pb-28">
      <header className="bg-white border-b border-[#E3D7BC] h-14 flex items-center justify-center gap-2 sticky top-0 md:top-16 z-20">
        <BrandLogo size="xs" />
        <h1 className="font-display text-xl font-semibold text-[#13361C]">
          Checkout
        </h1>
      </header>

      {cart.length === 0 && !receipt ? (
        <div className="py-24 px-6 text-center max-w-sm mx-auto flex flex-col items-center">
          <BrandLogo size="lg" className="mb-5 opacity-90" />
          <h2 className="font-display text-xl font-semibold text-[#13361C]">
            Your basket is empty
          </h2>
          <p className="mt-1.5 text-sm text-[#665B4B]">
            Add fresh milk, curd, paneer, or ghee from Jaanu&apos;s Farm to
            start your morning order.
          </p>
        </div>
      ) : (
        cart.length > 0 && (
          <div className="max-w-2xl mx-auto mt-4 space-y-3.5 px-4">
            {/* Delivery address */}
            <section className="bg-white rounded-2xl border border-[#E3D7BC] p-4 flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#F4EDE0] text-[#13361C] flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm text-[#13361C]">
                    Delivering to Home
                  </span>
                  <ShieldCheck className="w-4 h-4 text-[#5E8439] shrink-0" />
                </div>
                <p className="text-xs text-[#665B4B] truncate mt-0.5">
                  {locationAddress}
                </p>
              </div>
              <button
                type="button"
                onClick={onChangeAddress}
                className="text-xs font-bold text-[#13361C] hover:underline whitespace-nowrap shrink-0 px-2 py-1"
              >
                Change
              </button>
            </section>

            {/* Cart items */}
            <section className="bg-white rounded-2xl border border-[#E3D7BC] divide-y divide-[#EFE7D6]">
              {cart.map((item, idx) => {
                const unitPrice =
                  parseFloat(item.price.replace('₹', '').trim()) || 0;
                const lineTotal = unitPrice * item.quantity;

                return (
                  <div key={item.title} className="p-4 flex items-center gap-3.5">
                    <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-[#E3D7BC] bg-[#EFE7D6]">
                      <img
                        src={item.image}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-display text-base font-semibold text-[#13361C] truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#665B4B] tabular-nums mt-0.5">
                        {item.price} &times; {item.quantity} ={' '}
                        <span className="font-bold text-[#4F3017]">
                          ₹{lineTotal}
                        </span>
                      </p>
                    </div>
                    <div className="h-8 flex items-center rounded-lg border border-[#D9C79B] overflow-hidden bg-white">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${item.title}`}
                        onClick={() => updateQuantity(idx, -1)}
                        className="w-8 h-full flex items-center justify-center text-[#4F3017] hover:bg-[#F4EDE0] transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="min-w-[1.6rem] text-center text-xs font-bold tabular-nums text-[#13361C]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.title}`}
                        onClick={() => updateQuantity(idx, 1)}
                        className="w-8 h-full flex items-center justify-center text-[#13361C] hover:bg-[#F4EDE0] transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Saved payment methods (synced with Profile > Payment Methods) */}
            {savedMethods.length > 0 && (
              <section className="bg-white rounded-2xl border border-[#E3D7BC] p-4">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-sm font-bold text-[#4F3017]">
                    Saved Payment Methods
                  </h2>
                  <span className="text-[11px] text-[#665B4B]">One-tap pay</span>
                </div>
                <div className="divide-y divide-[#EFE7D6]">
                  {savedMethods.map((m) => {
                    const checked =
                      selectedMode === 'saved' && selectedSavedId === m.id;
                    return (
                      <label
                        key={m.id}
                        className="flex items-center gap-3 py-2.5 cursor-pointer"
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          checked={checked}
                          onChange={() => {
                            setSelectedMode('saved');
                            setSelectedSavedId(m.id);
                            setFormError(null);
                          }}
                          className="w-4 h-4 accent-[#13361C]"
                        />
                        <div className="w-8 h-8 rounded-lg bg-[#F4EDE0] text-[#13361C] flex items-center justify-center shrink-0">
                          {m.type === 'UPI' ? (
                            <Smartphone className="w-4 h-4" />
                          ) : m.type === 'Wallet' ? (
                            <Wallet className="w-4 h-4" />
                          ) : m.type === 'NetBank' ? (
                            <Landmark className="w-4 h-4" />
                          ) : (
                            <CreditCard className="w-4 h-4" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[#13361C] truncate">
                            {m.type} &middot; {m.number}
                          </p>
                          {(m.expiry || m.label) && (
                            <p className="text-[11px] text-[#665B4B] tabular-nums">
                              {m.label ? m.label : `Expires ${m.expiry}`}
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>
            )}

            {/* All Payment Options */}
            <section className="bg-white rounded-2xl border border-[#E3D7BC] p-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-sm font-bold text-[#4F3017]">
                  Payment Options
                </h2>
                <span className="flex items-center gap-1 text-[11px] text-[#5E8439] font-medium">
                  <Lock className="w-3 h-3" />
                  Encrypted
                </span>
              </div>

              <div className="divide-y divide-[#EFE7D6]">
                {PAYMENT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const checked = selectedMode === opt.value;
                  return (
                    <div key={opt.value} className="py-1">
                      <label className="flex items-center gap-3 py-2.5 cursor-pointer">
                        <input
                          type="radio"
                          name="paymentMethod"
                          value={opt.value}
                          checked={checked}
                          onChange={() => {
                            setSelectedMode(opt.value);
                            setFormError(null);
                          }}
                          className="w-4 h-4 accent-[#13361C]"
                        />
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            checked ? 'text-[#13361C]' : 'text-[#665B4B]'
                          }`}
                        />
                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-sm ${
                              checked
                                ? 'font-bold text-[#13361C]'
                                : 'font-semibold text-[#4F3017]'
                            }`}
                          >
                            {opt.label}
                          </p>
                          <p className="text-[11px] text-[#665B4B]">
                            {opt.subtitle}
                          </p>
                        </div>
                      </label>

                      {/* UPI Details */}
                      {checked && opt.value === 'UPI' && (
                        <div className="pl-7 pr-1 pb-3 space-y-3">
                          <div className="flex gap-1.5 p-1 rounded-xl bg-[#F4EDE0]">
                            <button
                              type="button"
                              onClick={() => setUpiSubMode('app')}
                              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                                upiSubMode === 'app'
                                  ? 'bg-white text-[#13361C] shadow-xs'
                                  : 'text-[#665B4B]'
                              }`}
                            >
                              UPI App / ID
                            </button>
                            <button
                              type="button"
                              onClick={() => setUpiSubMode('qr')}
                              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
                                upiSubMode === 'qr'
                                  ? 'bg-white text-[#13361C] shadow-xs'
                                  : 'text-[#665B4B]'
                              }`}
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              Scan QR
                            </button>
                          </div>

                          {upiSubMode === 'qr' ? (
                            <UpiQrCode
                              amount={grandTotal}
                              note={`Jaanus Farm ₹${grandTotal}`}
                            />
                          ) : (
                            <>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {UPI_APPS.map((app) => {
                                  const active = selectedUpiApp === app.id;
                                  return (
                                    <button
                                      key={app.id}
                                      type="button"
                                      onClick={() => setSelectedUpiApp(app.id)}
                                      className={`px-2.5 py-2.5 rounded-xl border text-center transition-all ${
                                        active
                                          ? 'border-[#13361C] bg-[#ECF4EE] text-[#13361C] font-bold'
                                          : 'border-[#E3D7BC] bg-[#FAF6EC]/60 text-[#4F3017] hover:border-[#5E8439]'
                                      }`}
                                    >
                                      <p className="text-xs whitespace-nowrap">
                                        {app.name}
                                      </p>
                                      <p className="text-[10px] text-[#665B4B] mt-0.5">
                                        {app.handle}
                                      </p>
                                    </button>
                                  );
                                })}
                              </div>
                              <div>
                                <label
                                  htmlFor="checkout-upi-id"
                                  className="block text-[11px] font-semibold text-[#4F3017] mb-1"
                                >
                                  Or enter UPI ID (optional)
                                </label>
                                <input
                                  id="checkout-upi-id"
                                  type="text"
                                  value={upiId}
                                  onChange={(e) => {
                                    setUpiId(e.target.value);
                                    setFormError(null);
                                  }}
                                  placeholder="yourname@okaxis"
                                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm text-[#1B241C] focus:outline-none focus:bg-white focus:border-[#13361C] focus:ring-2 focus:ring-[#5E8439]/20"
                                />
                                {upiId.trim() && (
                                  <label className="mt-2 flex items-center gap-2 text-xs text-[#665B4B] cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={saveUpi}
                                      onChange={(e) => setSaveUpi(e.target.checked)}
                                      className="accent-[#13361C]"
                                    />
                                    Save this UPI ID for faster checkout
                                  </label>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      )}

                      {/* Card Details */}
                      {checked && opt.value === 'Card' && (
                        <div className="pl-7 pr-1 pb-3 space-y-2.5">
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label
                                htmlFor="checkout-card-number"
                                className="text-[11px] font-semibold text-[#4F3017]"
                              >
                                Card Number
                              </label>
                              <span className="text-[11px] font-bold text-[#13361C]">
                                {cardBrand}
                              </span>
                            </div>
                            <input
                              id="checkout-card-number"
                              type="text"
                              inputMode="numeric"
                              value={cardNumber}
                              onChange={(e) => {
                                setCardNumber(formatCardNumber(e.target.value));
                                setFormError(null);
                              }}
                              placeholder="4242 4242 4242 4242"
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm tabular-nums text-[#1B241C] focus:outline-none focus:bg-white focus:border-[#13361C] focus:ring-2 focus:ring-[#5E8439]/20"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="checkout-card-holder"
                              className="block text-[11px] font-semibold text-[#4F3017] mb-1"
                            >
                              Name on Card
                            </label>
                            <input
                              id="checkout-card-holder"
                              type="text"
                              value={cardHolder}
                              onChange={(e) => {
                                setCardHolder(e.target.value);
                                setFormError(null);
                              }}
                              placeholder="Full name as printed on card"
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm text-[#1B241C] focus:outline-none focus:bg-white focus:border-[#13361C] focus:ring-2 focus:ring-[#5E8439]/20"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label
                                htmlFor="checkout-card-expiry"
                                className="block text-[11px] font-semibold text-[#4F3017] mb-1"
                              >
                                Expiry (MM/YY)
                              </label>
                              <input
                                id="checkout-card-expiry"
                                type="text"
                                inputMode="numeric"
                                value={cardExpiry}
                                onChange={(e) => {
                                  setCardExpiry(formatExpiry(e.target.value));
                                  setFormError(null);
                                }}
                                placeholder="12/29"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm tabular-nums text-[#1B241C] focus:outline-none focus:bg-white focus:border-[#13361C] focus:ring-2 focus:ring-[#5E8439]/20"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="checkout-card-cvv"
                                className="block text-[11px] font-semibold text-[#4F3017] mb-1"
                              >
                                CVV
                              </label>
                              <input
                                id="checkout-card-cvv"
                                type="password"
                                inputMode="numeric"
                                maxLength={cardBrand === 'Amex' ? 4 : 3}
                                value={cardCvv}
                                onChange={(e) => {
                                  setCardCvv(e.target.value.replace(/\D/g, ''));
                                  setFormError(null);
                                }}
                                placeholder="•••"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm tabular-nums text-[#1B241C] focus:outline-none focus:bg-white focus:border-[#13361C] focus:ring-2 focus:ring-[#5E8439]/20"
                              />
                            </div>
                          </div>
                          <label className="flex items-center gap-2 text-xs text-[#665B4B] cursor-pointer pt-0.5">
                            <input
                              type="checkbox"
                              checked={saveCard}
                              onChange={(e) => setSaveCard(e.target.checked)}
                              className="accent-[#13361C]"
                            />
                            Save masked card for future orders
                          </label>
                        </div>
                      )}

                      {/* Net Banking Details */}
                      {checked && opt.value === 'NetBank' && (
                        <div className="pl-7 pr-1 pb-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {NET_BANKING_BANKS.map((bank) => {
                            const active = selectedBank === bank.code;
                            return (
                              <button
                                key={bank.code}
                                type="button"
                                onClick={() => setSelectedBank(bank.code)}
                                className={`px-3 py-2.5 rounded-xl border text-left transition-all ${
                                  active
                                    ? 'border-[#13361C] bg-[#ECF4EE] text-[#13361C]'
                                    : 'border-[#E3D7BC] bg-[#FAF6EC]/60 text-[#4F3017] hover:border-[#5E8439]'
                                }`}
                              >
                                <p className="text-xs font-bold">{bank.shortName}</p>
                                <p className="text-[10px] text-[#665B4B] truncate">
                                  {bank.name}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Wallet Details */}
                      {checked && opt.value === 'Wallet' && (
                        <div className="pl-7 pr-1 pb-3 grid grid-cols-2 gap-2">
                          {WALLET_OPTIONS.map((w) => {
                            const active = selectedWallet === w.id;
                            return (
                              <button
                                key={w.id}
                                type="button"
                                onClick={() => setSelectedWallet(w.id)}
                                className={`px-3 py-2.5 rounded-xl border text-left transition-all ${
                                  active
                                    ? 'border-[#13361C] bg-[#ECF4EE] text-[#13361C]'
                                    : 'border-[#E3D7BC] bg-[#FAF6EC]/60 text-[#4F3017] hover:border-[#5E8439]'
                                }`}
                              >
                                <p className="text-xs font-bold">{w.name}</p>
                                <p className="text-[10px] text-[#665B4B]">
                                  {w.subtitle}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* COD Details */}
                      {checked && opt.value === 'COD' && (
                        <div className="pl-7 pr-1 pb-3 space-y-2">
                          <p className="text-xs text-[#665B4B]">
                            Pay by cash or UPI to our delivery partner when your
                            order reaches your doorstep.
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {COD_CHANGE_OPTIONS.map((pref) => {
                              const active = codChange === pref;
                              return (
                                <button
                                  key={pref}
                                  type="button"
                                  onClick={() => setCodChange(pref)}
                                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                                    active
                                      ? 'border-[#13361C] bg-[#13361C] text-[#FBF6E9]'
                                      : 'border-[#E3D7BC] bg-[#FAF6EC]/70 text-[#4F3017]'
                                  }`}
                                >
                                  {pref}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {formError && (
                <p
                  role="alert"
                  className="mt-2 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700"
                >
                  {formError}
                </p>
              )}
            </section>

            {/* Bill details */}
            <section
              ref={billRef}
              className="bg-white rounded-2xl border border-[#E3D7BC] p-4"
            >
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-[#4F3017]">
                  Bill Details
                </h2>
                <span className="text-[11px] font-medium text-[#5E8439]">
                  {deliveryFee === 0
                    ? 'Free delivery unlocked'
                    : `Add ₹${freeDeliveryRemaining} more for free delivery`}
                </span>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-[#665B4B]">
                  <span>Item Total</span>
                  <span className="font-medium text-[#1B241C] tabular-nums">
                    ₹{itemTotal}
                  </span>
                </div>
                <div className="flex justify-between text-[#665B4B]">
                  <span>Delivery Fee</span>
                  <span className="font-medium text-[#1B241C] tabular-nums">
                    {deliveryFee === 0 ? (
                      <span className="text-[#5E8439] font-semibold">Free</span>
                    ) : (
                      `₹${deliveryFee}`
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-[#665B4B]">
                  <span>Handling Charge</span>
                  <span className="font-medium text-[#1B241C] tabular-nums">
                    ₹{handlingCharge}
                  </span>
                </div>
                <hr className="border-[#E3D7BC] my-2.5" />
                <div className="flex justify-between text-base font-bold text-[#13361C]">
                  <span>Grand Total</span>
                  <span className="text-[#4F3017] tabular-nums">
                    ₹{grandTotal}
                  </span>
                </div>
              </div>
            </section>
          </div>
        )
      )}

      {/* Sticky Checkout Bar */}
      {cart.length > 0 && !receipt && (
        <div className="fixed bottom-16 md:bottom-0 left-0 right-0 z-30 bg-white border-t border-[#E3D7BC] shadow-[0_-6px_20px_rgba(19,54,28,0.08)]">
          <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={scrollToBill}
              className="text-left focus:outline-none group"
            >
              <p className="text-xl font-bold text-[#4F3017] tabular-nums leading-tight">
                ₹{grandTotal}
              </p>
              <p className="text-[11px] font-semibold text-[#13361C] group-hover:underline">
                View detailed bill
              </p>
            </button>
            <button
              type="button"
              disabled={isProcessingPayment}
              onClick={() => void handleConfirmOrder()}
              className="min-w-[180px] h-12 px-5 rounded-xl bg-[#13361C] text-[#FBF6E9] font-bold text-sm hover:bg-[#0E2915] disabled:opacity-60 transition-colors flex items-center justify-center gap-1 whitespace-nowrap"
            >
              {isProcessingPayment ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/35 border-t-white rounded-full animate-spin" />
                  <span>Processing...</span>
                </span>
              ) : (
                <>
                  <span>{ctaLabel}</span>
                  <ChevronRight className="w-4 h-4 text-[#E6D4A3]" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Order Receipt Modal */}
      {receipt && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[1300] bg-[#0E2915]/65 flex items-center justify-center p-4"
        >
          <div className="bg-[#FAF6EC] rounded-3xl p-6 sm:p-7 max-w-sm w-full text-center shadow-2xl border-2 border-[#D9C79B] flex flex-col items-center">
            <BrandLogo size="md" className="mb-1" />
            <MilkAnimation className="w-20 h-20" loop={false} />
            <div className="flex items-center gap-1.5 text-[#13361C] mt-1">
              <Check className="w-5 h-5 text-[#5E8439]" />
              <h2 className="font-display text-2xl font-semibold">
                Order Placed
              </h2>
            </div>
            <p className="text-[11px] font-semibold text-[#4F3017] italic">
              Pure as Mother&apos;s Milk
            </p>

            <div className="mt-4 w-full bg-white rounded-2xl border border-[#E3D7BC] p-3.5 text-left space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#665B4B]">Order ID</span>
                <span className="font-bold text-[#13361C] tabular-nums">
                  {formatOrderCode(receipt.orderId)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#665B4B]">Transaction Ref</span>
                <span className="font-mono font-semibold text-[#4F3017] tabular-nums">
                  {receipt.transactionId}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#665B4B] shrink-0">Payment</span>
                <span className="font-semibold text-[#1B241C] truncate">
                  {receipt.details || receipt.method}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#665B4B]">Status</span>
                <span
                  className={`font-bold ${
                    receipt.status === 'Paid' ? 'text-[#5E8439]' : 'text-[#B68B38]'
                  }`}
                >
                  {receipt.status === 'Paid' ? 'Paid' : 'Pay on Delivery'}
                </span>
              </div>
              <hr className="border-[#EFE7D6] my-1.5" />
              <div className="flex justify-between text-sm font-bold text-[#13361C]">
                <span>Total</span>
                <span className="tabular-nums text-[#4F3017]">
                  ₹{receipt.total}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleTrackNow}
              className="mt-5 w-full h-12 rounded-xl bg-[#13361C] text-[#FBF6E9] font-bold text-sm hover:bg-[#0E2915] transition-colors"
            >
              Track Order Now
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
