import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { signInUser } from '../services/dataService';
import { BrandLogo } from './BrandLogo';
import type { AppUser } from '../types';

interface LoginScreenProps {
  onLoginSuccess: (user: AppUser, isAdmin: boolean) => void;
  onGoToSignUp: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLoginSuccess,
  onGoToSignUp,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedPass = password.trim();

    if (!trimmedEmail || !trimmedPass) {
      setError('Please enter all fields');
      return;
    }

    setIsLoading(true);
    setError('');
    try {
      const result = await signInUser(trimmedEmail, trimmedPass);
      if (result.error || !result.user) {
        setError(result.error || 'Login failed. Please try again.');
        return;
      }
      onLoginSuccess(result.user, Boolean(result.isAdmin));
    } catch {
      setError('An unexpected error occurred. Check your connection.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-[#FAF6EC] to-[#F1E8D2] flex items-center justify-center px-5 pt-10 pb-24">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#E3D7BC] p-7 sm:p-9 shadow-xl shadow-[#4F3017]/8 flex flex-col items-center">
        <div className="p-1.5 rounded-full bg-[#FAF6EC] ring-2 ring-[#D9C79B] mb-4">
          <BrandLogo size="lg" ring={false} />
        </div>

        <h1 className="font-display text-3xl font-semibold text-[#13361C] tracking-tight">
          Jaanu&apos;s Farm
        </h1>
        <p className="mt-0.5 text-xs font-semibold text-[#4F3017] italic">
          Pure as Mother&apos;s Milk
        </p>

        <form onSubmit={handleLogin} className="w-full mt-7 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold text-[#4F3017] mb-1.5"
            >
              Email or Username
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#665B4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="login-email"
                type="text"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-[#1B241C] text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5E8439]/25 focus:border-[#13361C]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-[#4F3017] mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#665B4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-10 pr-11 py-3 rounded-xl border border-[#E3D7BC] bg-[#FAF6EC]/60 text-[#1B241C] text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#5E8439]/25 focus:border-[#13361C]"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#665B4B] hover:text-[#13361C]"
              >
                {showPassword ? (
                  <Eye className="w-4 h-4" />
                ) : (
                  <EyeOff className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-700 text-center font-medium">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-12 rounded-xl bg-[#13361C] text-[#FBF6E9] font-bold text-sm hover:bg-[#0E2915] disabled:opacity-60 transition-colors flex items-center justify-center shadow-sm"
          >
            {isLoading ? (
              <span className="w-5 h-5 border-2 border-white/35 border-t-white rounded-full animate-spin" />
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        <div className="mt-6 flex items-center gap-1.5 text-sm text-[#665B4B]">
          <span>New to Jaanu&apos;s Farm?</span>
          <button
            type="button"
            onClick={onGoToSignUp}
            className="font-bold text-[#13361C] hover:underline whitespace-nowrap"
          >
            Register Now
          </button>
        </div>
      </div>
    </div>
  );
};
