import React, { useEffect, useRef, useState } from 'react';
import Lottie, { type LottieRefCurrentProps } from 'lottie-react';
import { Milk } from 'lucide-react';

interface MilkAnimationProps {
  className?: string;
  loop?: boolean;
  speed?: number;
  onLoaded?: (durationSec: number) => void;
  onComplete?: () => void;
  onEnterFrame?: (progress: number) => void;
}

interface LottieJson {
  fr?: number;
  ip?: number;
  op?: number;
  [key: string]: unknown;
}

let cachedAnimation: LottieJson | null = null;
let inflightPromise: Promise<LottieJson | null> | null = null;

export function preloadMilkAnimation(): Promise<LottieJson | null> {
  if (cachedAnimation) return Promise.resolve(cachedAnimation);
  if (inflightPromise) return inflightPromise;
  inflightPromise = fetch('/assets/animations/Milk.json')
    .then((res) => (res.ok ? (res.json() as Promise<LottieJson>) : null))
    .then((json) => {
      if (json) {
        cachedAnimation = json;
      }
      return json;
    })
    .catch(() => null);
  return inflightPromise;
}

// Kick off preload immediately at module evaluation so Milk.json is warm before first paint finishes
if (typeof window !== 'undefined') {
  void preloadMilkAnimation();
}

export const MilkAnimation: React.FC<MilkAnimationProps> = ({
  className = 'w-56 h-56',
  loop = true,
  speed = 1,
  onLoaded,
  onComplete,
  onEnterFrame,
}) => {
  const [data, setData] = useState<LottieJson | null>(cachedAnimation);
  const lottieRef = useRef<LottieRefCurrentProps | null>(null);
  const reportedRef = useRef(false);

  useEffect(() => {
    let active = true;
    if (cachedAnimation) {
      setData(cachedAnimation);
      return;
    }
    void preloadMilkAnimation().then((json) => {
      if (active && json) {
        setData(json);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!data) return;
    if (lottieRef.current) {
      lottieRef.current.setSpeed(speed);
    }
    if (!reportedRef.current && onLoaded) {
      reportedRef.current = true;
      const fr = data.fr || 60;
      const ip = data.ip || 0;
      const op = data.op || 300;
      onLoaded(Math.max(1, (op - ip) / fr / speed));
    }
  }, [data, speed, onLoaded]);

  if (!data) {
    return (
      <div
        className={`${className} flex items-center justify-center rounded-full bg-[#EDE2C6]/60 text-[#13361C]`}
      >
        <Milk className="w-1/2 h-1/2 stroke-[1.5] animate-pulse" />
      </div>
    );
  }

  return (
    <div className={className}>
      <Lottie
        lottieRef={lottieRef}
        animationData={data}
        loop={loop}
        autoplay
        onComplete={onComplete}
        onEnterFrame={(e) => {
          if (!onEnterFrame) return;
          const ev = e as { currentTime?: number; totalTime?: number };
          if (ev.totalTime && ev.totalTime > 0 && typeof ev.currentTime === 'number') {
            onEnterFrame(Math.min(1, Math.max(0, ev.currentTime / ev.totalTime)));
          }
        }}
        className="w-full h-full"
      />
    </div>
  );
};
