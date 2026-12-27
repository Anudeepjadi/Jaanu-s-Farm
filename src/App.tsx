import React, { useCallback, useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { AppProvider, useApp } from './context/AppContext';
import { getStoredSession } from './services/dataService';
import type { AppScreen } from './types';
import { SplashScreen } from './components/SplashScreen';
import { LoginScreen } from './components/LoginScreen';
import { SignUpScreen } from './components/SignUpScreen';
import { OtpScreen } from './components/OtpScreen';
import { HomeShell } from './components/HomeShell';
import { AdminDashboard } from './components/AdminDashboard';
import { Toast } from './components/Toast';
import { InstallAppButton } from './components/InstallAppButton';

const GOOGLE_MAPS_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';

const AppRouter: React.FC = () => {
  const { setUser, logout } = useApp();
  const [screen, setScreen] = useState<AppScreen>('splash');

  const handleSplashComplete = useCallback(() => {
    const existing = getStoredSession();
    if (existing) {
      setUser(existing);
      setScreen(existing.role === 'Admin' ? 'admin' : 'home');
    } else {
      setScreen('login');
    }
  }, [setUser]);

  const handleLogout = useCallback(async () => {
    await logout();
    setScreen('login');
  }, [logout]);

  return (
    <>
      {screen === 'splash' && (
        <SplashScreen onComplete={handleSplashComplete} />
      )}
      {screen === 'login' && (
        <LoginScreen
          onLoginSuccess={(loggedInUser, isAdmin) => {
            setUser(loggedInUser);
            setScreen(isAdmin ? 'admin' : 'home');
          }}
          onGoToSignUp={() => setScreen('signup')}
        />
      )}
      {screen === 'signup' && (
        <SignUpScreen
          onBack={() => setScreen('login')}
          onProceedToOtp={() => setScreen('otp')}
        />
      )}
      {screen === 'otp' && (
        <OtpScreen
          onBack={() => setScreen('signup')}
          onVerified={(newUser) => {
            setUser(newUser);
            setScreen('home');
          }}
        />
      )}
      {screen === 'home' && <HomeShell onLogout={() => void handleLogout()} />}
      {screen === 'admin' && (
        <AdminDashboard onLogout={() => void handleLogout()} />
      )}
      <InstallAppButton
        hidden={screen === 'splash'}
        placement={screen === 'home' ? 'home' : screen === 'admin' ? 'admin' : 'auth'}
      />
      <Toast />
    </>
  );
};

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const appTree = (
    <AppProvider>
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-[2000] shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <AppRouter />
    </AppProvider>
  );

  if (GOOGLE_MAPS_API_KEY) {
    return (
      <APIProvider
        apiKey={GOOGLE_MAPS_API_KEY}
        region="IN"
        language="en"
      >
        {appTree}
      </APIProvider>
    );
  }

  return appTree;
}
