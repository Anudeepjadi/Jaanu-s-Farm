import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BrandLogo } from './BrandLogo';
import { MilkAnimation } from './MilkAnimation';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [animReady, setAnimReady] = useState(false);
  const finishedRef = useRef(false);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onComplete();
  }, [onComplete]);

  // Honor ?autostart=1 for instant entry when requested
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        finish();
        return;
      }
    }
    // Safety fallback only in case Milk.json fails to load or animation doesn't fire onComplete
    const safetyTimer = window.setTimeout(() => {
      finish();
    }, 9500);
    return () => window.clearTimeout(safetyTimer);
  }, [finish]);

  const handleLoaded = useCallback(() => {
    setAnimReady(true);
  }, []);

  const handleFrame = useCallback((p: number) => {
    setProgress(p);
  }, []);

  const handleAnimComplete = useCallback(() => {
    setProgress(1);
    window.setTimeout(() => {
      finish();
    }, 280);
  }, [finish]);

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-gradient-to-b from-[#FAF6EC] via-[#FBF8F0] to-[#F1E8D2] px-6 py-10 text-center">
      <div className="flex flex-col items-center max-w-sm w-full">
        <div className="p-2 rounded-full bg-white/90 ring-2 ring-[#D9C79B] shadow-md shadow-[#13361C]/10">
          <BrandLogo size="lg" ring={false} />
        </div>

        <h1 className="mt-4 font-display text-3xl sm:text-4xl font-semibold text-[#13361C] tracking-tight text-balance">
          Jaanu&apos;s Farm
        </h1>
        <p className="mt-1 text-sm font-semibold text-[#4F3017] italic">
          Pure as Mother&apos;s Milk
        </p>

        {/* Full-size Milk.json Lottie showcase playing smoothly at natural pace */}
        <div className="mt-3 w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center">
          <MilkAnimation
            className="w-full h-full"
            loop={false}
            speed={1}
            onLoaded={handleLoaded}
            onEnterFrame={handleFrame}
            onComplete={handleAnimComplete}
          />
        </div>

        <div className="w-48 mt-1">
          <div className="h-1.5 w-full rounded-full bg-[#E3D7BC] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#13361C] to-[#5E8439] transition-[width] duration-100 ease-linear"
              style={{ width: `${Math.round((animReady ? Math.max(0.06, progress) : 0.04) * 100)}%` }}
            />
          </div>
        </div>
        <p className="mt-2.5 text-xs text-[#665B4B] whitespace-nowrap">
          Fresh Milk &middot; Pure Quality &middot; Fast Delivery
        </p>

        <button
          type="button"
          onClick={finish}
          className="mt-6 px-8 py-3 rounded-xl bg-[#13361C] text-[#FBF6E9] text-sm font-semibold hover:bg-[#0E2915] transition-colors shadow-md shadow-[#13361C]/15 whitespace-nowrap"
        >
          Enter Farm Store
        </button>
      </div>
    </div>
  );
};
