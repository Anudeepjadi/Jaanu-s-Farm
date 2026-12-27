import React, { useState } from 'react';
import { ArrowLeft, User, Mail, Phone, Lock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BrandLogo } from './BrandLogo';

interface SignUpScreenProps {
  onBack: () => void;
  onProceedToOtp: () => void;
}

export const SignUpScreen: React.FC<SignUpScreenProps> = ({
  onBack,
  onProceedToOtp,
}) => {
  const { setPendingSignup } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    const em = email.trim();
    const ph = phone.trim();
    const pw = password.trim();

    if (!n || !em || !ph || !pw) {
      setError('Please fill all fields');
      return;
    }
    if (!em.includes('@')) {
      setError('Invalid email address');
      return;
    }
    if (ph.length < 10) {
      setError('Invalid phone number');
      return;
    }
    if (pw.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setError('');
    setPendingSignup({ name: n, email: em, phone: ph, password: pw });
    onProceedToOtp();
  };

  return (
    <div className="min-h-screen w-full bg-[#FAF6EC] flex flex-col">
      <header className="w-full h-14 px-4 bg-white flex items-center justify-between border-b border-[#E3D7BC]">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to login"
          className="w-9 h-9 rounded-full flex items-center justify-center text-[#13361C] hover:bg-[#F4EDE0]"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <BrandLogo size="xs" />
          <h1 className="font-display text-lg font-semibold text-[#13361C]">
            Create Account
          </h1>
        </div>
        <div className="w-9" />
      </header>

      <div className="flex-1 flex items-center justify-center px-5 py-8">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#E3D7BC] p-7 sm:p-8 shadow-lg shadow-[#4F3017]/6">
          <div className="flex flex-col items-center text-center mb-6">
            <BrandLogo size="md" className="mb-3" />
            <h2 className="font-display text-2xl font-semibold text-[#13361C]">
              Join Jaanu&apos;s Farm
            </h2>
            <p className="mt-1 text-xs font-medium text-[#4F3017] italic">
              Pure as Mother&apos;s Milk
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="signup-name"
                className="block text-xs font-semibold text-[#4F3017] mb-1"
              >
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#665B4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="signup-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5E8439]/25 focus:border-[#13361C]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-email"
                className="block text-xs font-semibold text-[#4F3017] mb-1"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#665B4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="signup-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5E8439]/25 focus:border-[#13361C]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-phone"
                className="block text-xs font-semibold text-[#4F3017] mb-1"
              >
                Mobile Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#665B4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="signup-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5E8439]/25 focus:border-[#13361C]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-password"
                className="block text-xs font-semibold text-[#4F3017] mb-1"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#665B4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="signup-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a password"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5E8439]/25 focus:border-[#13361C]"
                />
              </div>
            </div>

            {error && (
              <p className="text-xs text-red-700 text-center font-medium">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full h-12 mt-1 rounded-xl bg-[#13361C] text-[#FBF6E9] font-bold text-sm hover:bg-[#0E2915] transition-colors"
            >
              Verify Mobile &amp; Register
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
