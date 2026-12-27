import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { signUpUser } from '../services/dataService';
import { BrandLogo } from './BrandLogo';
import type { AppUser } from '../types';

interface OtpScreenProps {
  onBack: () => void;
  onVerified: (user: AppUser) => void;
}

export const OtpScreen: React.FC<OtpScreenProps> = ({ onBack, onVerified }) => {
  const { pendingSignup, setPendingSignup, showToast } = useApp();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingSignup) {
      setError('Registration session expired. Please try again.');
      return;
    }

    if (otp.trim() !== '123456') {
      setError('Invalid OTP. Use 123456 for testing.');
      return;
    }

    setIsLoading(true);
    setError('');
    const result = await signUpUser(
      pendingSignup.email,
      pendingSignup.password,
      pendingSignup.name,
      pendingSignup.phone
    );
    setIsLoading(false);

    if (result.error || !result.user) {
      setError(result.error || 'Registration failed.');
      return;
    }

    setPendingSignup(null);
    showToast('Welcome to Jaanu\'s Farm!', 'success');
    onVerified(result.user);
  };

  return (
    <div className="min-h-screen w-full bg-[#FAF6EC] flex flex-col">
      <header className="w-full h-14 px-4 bg-white flex items-center justify-between border-b border-[#E3D7BC]">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to sign up"
          className="w-9 h-9 rounded-full flex items-center justify-center text-[#13361C] hover:bg-[#F4EDE0]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <BrandLogo size="xs" />
          <h1 className="font-display text-lg font-semibold text-[#13361C]">
            OTP Verification
          </h1>
        </div>
        <div className="w-9" />
      </header>

      <div className="flex-1 flex items-center justify-center px-5 py-8">
        <form
          onSubmit={handleVerify}
          className="w-full max-w-sm bg-white rounded-3xl border border-[#E3D7BC] p-7 shadow-lg shadow-[#4F3017]/6 flex flex-col items-center text-center"
        >
          <BrandLogo size="md" className="mb-4" />

          <h2 className="font-display text-xl font-semibold text-[#13361C]">
            Verify {pendingSignup?.phone || 'your number'}
          </h2>
          <p className="mt-2 text-xs text-[#665B4B] whitespace-pre-line leading-relaxed">
            {'Enter the 6-digit code sent to you\n(Test code: 123456)'}
          </p>

          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={otp}
            onChange={(e) =>
              setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
            }
            aria-label="6-digit OTP code"
            placeholder="000000"
            className="w-full mt-6 py-3 px-4 text-center text-2xl font-bold tracking-[0.45em] tabular-nums rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-[#13361C] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5E8439]/25 focus:border-[#13361C]"
          />

          {error && (
            <p className="mt-3 text-xs text-red-700 font-medium">{error}</p>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-12 mt-6 rounded-xl bg-[#13361C] text-[#FBF6E9] font-bold text-sm hover:bg-[#0E2915] disabled:opacity-60 transition-colors flex items-center justify-center"
          >
            {isLoading ? (
              <span className="w-5 h-5 border-2 border-white/35 border-t-white rounded-full animate-spin" />
            ) : (
              'Verify & Create Account'
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
