import React, { useState } from 'react';
import { ArrowLeft, MapPin, Trash2, Plus } from 'lucide-react';
import { getSavedAddresses, saveAddresses } from '../services/dataService';
import { BrandLogo } from './BrandLogo';

interface ManageAddressesScreenProps {
  onBack: () => void;
}

export const ManageAddressesScreen: React.FC<ManageAddressesScreenProps> = ({
  onBack,
}) => {
  const [addresses, setAddresses] = useState<string[]>(() =>
    getSavedAddresses()
  );
  const [showDialog, setShowDialog] = useState(false);
  const [newAddress, setNewAddress] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newAddress.trim();
    if (!trimmed) return;
    const next = [...addresses, trimmed];
    setAddresses(next);
    saveAddresses(next);
    setNewAddress('');
    setShowDialog(false);
  };

  const handleDelete = (index: number) => {
    const next = addresses.filter((_, i) => i !== index);
    setAddresses(next);
    saveAddresses(next);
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
            Manage Addresses
          </h1>
        </div>
        <div className="w-9" />
      </header>

      <div className="flex-1 overflow-y-auto p-4 max-w-2xl w-full mx-auto">
        {addresses.length === 0 ? (
          <div className="py-24 text-center text-[#665B4B] text-sm font-medium">
            No addresses saved yet.
          </div>
        ) : (
          <div className="space-y-3">
            {addresses.map((addr, idx) => (
              <div
                key={`${addr}-${idx}`}
                className="bg-white rounded-2xl border border-[#E3D7BC] p-4 flex items-start gap-3"
              >
                <div className="w-9 h-9 rounded-xl bg-[#F4EDE0] text-[#13361C] flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <p className="flex-1 text-sm text-[#1B241C] leading-relaxed pt-1">
                  {addr}
                </p>
                <button
                  type="button"
                  aria-label="Delete address"
                  onClick={() => handleDelete(idx)}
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
        aria-label="Add new address"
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
              Add New Address
            </h2>
            <textarea
              rows={3}
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder="Enter full address"
              className="mt-4 w-full px-3.5 py-2.5 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm text-[#1B241C] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5E8439]/25 focus:border-[#13361C]"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowDialog(false);
                  setNewAddress('');
                }}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-[#665B4B] hover:bg-[#F4EDE0]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#13361C] text-[#FBF6E9] text-sm font-semibold hover:bg-[#0E2915]"
              >
                Add
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
