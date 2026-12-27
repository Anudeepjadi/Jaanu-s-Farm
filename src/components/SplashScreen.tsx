import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BrandLogo } from './BrandLogo';
import { MilkAnimation } from './MilkAnimation';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [leaving, setLeaving] = useState(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const finishedRef = useRef(false);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setLeaving(true);
    window.setTimeout(() => {
      onComplete();
    }, 220);
  }, [onComplete]);

  // Honor ?autostart=1 for instant entry when requested
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        finishedRef.current = true;
        onComplete();
        return;
      }
    }
    const safetyTimer = window.setTimeout(() => {
      finish();
    }, 8000);
    return () => window.clearTimeout(safetyTimer);
  }, [finish, onComplete]);

  // Update progress bar directly on DOM node to avoid 60fps React re-renders
  const handleFrame = useCallback((p: number) => {
    const el = progressBarRef.current;
    if (el) {
      const pct = Math.max(6, Math.round(p * 100));
      el.style.transform = `scaleX(${pct / 100})`;
    }
  }, []);

  const handleAnimComplete = useCallback(() => {
    if (progressBarRef.current) {
      progressBarRef.current.style.transform = 'scaleX(1)';
    }
    window.setTimeout(() => {
      finish();
    }, 180);
  }, [finish]);

  return (
    <div
      className={`min-h-screen w-full flex flex-col items-center justify-center bg-gradient-to-b from-[#FAF6EC] via-[#FBF8F0] to-[#F1E8D2] px-6 py-10 text-center transition-opacity duration-200 ease-out ${
        leaving ? 'opacity-0' : 'opacity-100'
      }`}
    >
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

        {/* Bundled Milk.json Lottie playing immediately on frame 1 at 60fps */}
        <div className="mt-3 w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center">
          <MilkAnimation
            className="w-full h-full"
            loop={false}
            speed={1}
            onEnterFrame={handleFrame}
            onComplete={handleAnimComplete}
          />
        </div>

        <div className="w-48 mt-1">
          <div className="h-1.5 w-full rounded-full bg-[#E3D7BC] overflow-hidden">
            <div
              ref={progressBarRef}
              className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#13361C] to-[#5E8439]"
              style={{ transform: 'scaleX(0.06)', willChange: 'transform' }}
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
