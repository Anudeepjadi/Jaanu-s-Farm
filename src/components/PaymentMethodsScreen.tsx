import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CreditCard,
  Smartphone,
  Wallet,
  Landmark,
  Trash2,
  Plus,
} from 'lucide-react';
import {
  subscribePaymentMethods,
  savePaymentMethods,
} from '../services/dataService';
import type { PaymentMethodRecord } from '../types';
import {
  NET_BANKING_BANKS,
  WALLET_OPTIONS,
  detectCardBrand,
  formatCardNumber,
  formatExpiry,
  isValidCardNumber,
  isValidExpiry,
  isValidUpiId,
  maskCardNumber,
} from '../utils/payment';
import { BrandLogo } from './BrandLogo';

interface PaymentMethodsScreenProps {
  onBack: () => void;
}

type NewMethodKind = 'Card' | 'UPI' | 'Wallet' | 'NetBank';

export const PaymentMethodsScreen: React.FC<PaymentMethodsScreenProps> = ({
  onBack,
}) => {
  const [methods, setMethods] = useState<PaymentMethodRecord[]>([]);
  const [showDialog, setShowDialog] = useState(false);
  const [methodType, setMethodType] = useState<NewMethodKind>('Card');
  const [details, setDetails] = useState('');
  const [holderName, setHolderName] = useState('');
  const [expiry, setExpiry] = useState('');
  const [selectedBank, setSelectedBank] = useState(NET_BANKING_BANKS[0].code);
  const [selectedWallet, setSelectedWallet] = useState(WALLET_OPTIONS[0].name);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribePaymentMethods(setMethods);
    return unsub;
  }, []);

  const resetForm = () => {
    setDetails('');
    setHolderName('');
    setExpiry('');
    setError(null);
    setMethodType('Card');
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let newRecord: PaymentMethodRecord;

    if (methodType === 'Card') {
      if (!isValidCardNumber(details)) {
        setError('Please enter a valid 15–16 digit card number.');
        return;
      }
      if (!isValidExpiry(expiry)) {
        setError('Please enter a valid future expiry (MM/YY).');
        return;
      }
      const brand = detectCardBrand(details);
      newRecord = {
        id: `pm-${Date.now()}`,
        type: brand,
        number: maskCardNumber(details),
        expiry: expiry.trim(),
        holderName: holderName.trim() || undefined,
      };
    } else if (methodType === 'UPI') {
      const trimmed = details.trim();
      if (!isValidUpiId(trimmed)) {
        setError('Please enter a valid UPI ID (e.g. name@okaxis).');
        return;
      }
      newRecord = {
        id: `pm-${Date.now()}`,
        type: 'UPI',
        number: trimmed,
        expiry: '',
      };
    } else if (methodType === 'Wallet') {
      newRecord = {
        id: `pm-${Date.now()}`,
        type: 'Wallet',
        number: details.trim() || selectedWallet,
        expiry: '',
        label: selectedWallet,
      };
    } else {
      const bank =
        NET_BANKING_BANKS.find((b) => b.code === selectedBank) ??
        NET_BANKING_BANKS[0];
      newRecord = {
        id: `pm-${Date.now()}`,
        type: 'NetBank',
        number: bank.name,
        expiry: '',
        label: bank.shortName,
      };
    }

    savePaymentMethods([newRecord, ...methods]);
    resetForm();
    setShowDialog(false);
  };

  const handleDelete = (id: string) => {
    savePaymentMethods(methods.filter((m) => m.id !== id));
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-[#FAF6EC] flex flex-col">
      <header className="bg-white border-b border-[#E3D7BC] h-14 px-4 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-9 h-9 rounded-full flex items-center justify-center text-[#13361C] hover:bg-[#F4EDE0]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <BrandLogo size="xs" />
          <h1 className="font-display text-lg font-semibold text-[#13361C]">
            Payment Methods
          </h1>
        </div>
        <div className="w-9" />
      </header>

      <div className="flex-1 overflow-y-auto p-4 max-w-2xl w-full mx-auto">
        {methods.length === 0 ? (
          <div className="py-24 text-center text-[#665B4B] text-sm font-medium">
            No payment methods saved yet.
          </div>
        ) : (
          <div className="space-y-3">
            {methods.map((m) => (
              <div
                key={m.id}
                className="bg-white rounded-2xl border border-[#E3D7BC] p-4 flex items-center gap-3.5"
              >
                <div className="w-10 h-10 rounded-xl bg-[#F4EDE0] text-[#13361C] flex items-center justify-center shrink-0">
                  {m.type === 'UPI' ? (
                    <Smartphone className="w-5 h-5" />
                  ) : m.type === 'Wallet' ? (
                    <Wallet className="w-5 h-5" />
                  ) : m.type === 'NetBank' ? (
                    <Landmark className="w-5 h-5" />
                  ) : (
                    <CreditCard className="w-5 h-5" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#13361C] truncate">
                    {m.type} &middot; {m.number}
                  </p>
                  <p className="text-xs text-[#665B4B] tabular-nums mt-0.5">
                    {m.expiry
                      ? `Expiry ${m.expiry}${m.holderName ? ` · ${m.holderName}` : ''}`
                      : m.label || 'Ready for one-tap checkout'}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${m.type} ${m.number}`}
                  onClick={() => handleDelete(m.id)}
                  className="p-2 rounded-full text-red-700 hover:bg-red-50 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => setShowDialog(true)}
        aria-label="Add payment method"
        className="fixed bottom-6 right-6 w-14 h-14 rounded-2xl bg-[#13361C] text-[#FBF6E9] shadow-lg hover:bg-[#0E2915] flex items-center justify-center transition-colors"
      >
        <Plus className="w-6 h-6" />
      </button>

      {showDialog && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[1100] bg-[#0E2915]/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleAdd}
            className="bg-white rounded-2xl border border-[#E3D7BC] p-6 max-w-md w-full shadow-2xl"
          >
            <h2 className="font-display text-lg font-semibold text-[#13361C]">
              Add Payment Method
            </h2>
            <div className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="pm-type"
                  className="block text-xs font-semibold text-[#4F3017] mb-1"
                >
                  Method Type
                </label>
                <select
                  id="pm-type"
                  value={methodType}
                  onChange={(e) => {
                    setMethodType(e.target.value as NewMethodKind);
                    setDetails('');
                    setError(null);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm text-[#1B241C] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5E8439]/25 focus:border-[#13361C]"
                >
                  <option value="Card">Credit / Debit Card</option>
                  <option value="UPI">UPI ID</option>
                  <option value="Wallet">Wallet</option>
                  <option value="NetBank">Net Banking</option>
                </select>
              </div>

              {methodType === 'Card' && (
                <>
                  <div>
                    <label
                      htmlFor="pm-card-number"
                      className="block text-xs font-semibold text-[#4F3017] mb-1"
                    >
                      Card Number ({detectCardBrand(details)})
                    </label>
                    <input
                      id="pm-card-number"
                      type="text"
                      inputMode="numeric"
                      value={details}
                      onChange={(e) => setDetails(formatCardNumber(e.target.value))}
                      placeholder="4242 4242 4242 4242"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm tabular-nums text-[#1B241C] focus:outline-none focus:bg-white focus:border-[#13361C]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="pm-expiry"
                        className="block text-xs font-semibold text-[#4F3017] mb-1"
                      >
                        Expiry (MM/YY)
                      </label>
                      <input
                        id="pm-expiry"
                        type="text"
                        inputMode="numeric"
                        value={expiry}
                        onChange={(e) => setExpiry(formatExpiry(e.target.value))}
                        placeholder="12/29"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm tabular-nums text-[#1B241C] focus:outline-none focus:bg-white focus:border-[#13361C]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pm-holder"
                        className="block text-xs font-semibold text-[#4F3017] mb-1"
                      >
                        Name (optional)
                      </label>
                      <input
                        id="pm-holder"
                        type="text"
                        value={holderName}
                        onChange={(e) => setHolderName(e.target.value)}
                        placeholder="Cardholder"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm text-[#1B241C] focus:outline-none focus:bg-white focus:border-[#13361C]"
                      />
                    </div>
                  </div>
                </>
              )}

              {methodType === 'UPI' && (
                <div>
                  <label
                    htmlFor="pm-upi"
                    className="block text-xs font-semibold text-[#4F3017] mb-1"
                  >
                    UPI ID
                  </label>
                  <input
                    id="pm-upi"
                    type="text"
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="yourname@okaxis"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm text-[#1B241C] focus:outline-none focus:bg-white focus:border-[#13361C]"
                  />
                </div>
              )}

              {methodType === 'Wallet' && (
                <>
                  <div>
                    <label
                      htmlFor="pm-wallet"
                      className="block text-xs font-semibold text-[#4F3017] mb-1"
                    >
                      Wallet Provider
                    </label>
                    <select
                      id="pm-wallet"
                      value={selectedWallet}
                      onChange={(e) => setSelectedWallet(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm text-[#1B241C] focus:outline-none focus:bg-white focus:border-[#13361C]"
                    >
                      {WALLET_OPTIONS.map((w) => (
                        <option key={w.id} value={w.name}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="pm-wallet-phone"
                      className="block text-xs font-semibold text-[#4F3017] mb-1"
                    >
                      Linked mobile / handle (optional)
                    </label>
                    <input
                      id="pm-wallet-phone"
                      type="text"
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder="e.g. 9876543210"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm text-[#1B241C] focus:outline-none focus:bg-white focus:border-[#13361C]"
                    />
                  </div>
                </>
              )}

              {methodType === 'NetBank' && (
                <div>
                  <label
                    htmlFor="pm-bank"
                    className="block text-xs font-semibold text-[#4F3017] mb-1"
                  >
                    Select Bank
                  </label>
                  <select
                    id="pm-bank"
                    value={selectedBank}
                    onChange={(e) => setSelectedBank(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm text-[#1B241C] focus:outline-none focus:bg-white focus:border-[#13361C]"
                  >
                    {NET_BANKING_BANKS.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {error && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {error}
                </p>
              )}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowDialog(false);
                  resetForm();
                }}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-[#665B4B] hover:bg-[#F4EDE0]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#13361C] text-[#FBF6E9] text-sm font-semibold hover:bg-[#0E2915]"
              >
                Save Method
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
