import React, { useEffect, useRef } from 'react';
import Lottie, { type LottieRefCurrentProps } from 'lottie-react';
import milkAnimationData from '../assets/animations/Milk.json';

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

const ANIMATION_DATA = milkAnimationData as LottieJson;

export function preloadMilkAnimation(): Promise<LottieJson | null> {
  return Promise.resolve(ANIMATION_DATA);
}

export const MilkAnimation: React.FC<MilkAnimationProps> = ({
  className = 'w-56 h-56',
  loop = true,
  speed = 1,
  onLoaded,
  onComplete,
  onEnterFrame,
}) => {
  const lottieRef = useRef<LottieRefCurrentProps | null>(null);
  const reportedRef = useRef(false);
  const onEnterFrameRef = useRef(onEnterFrame);
  onEnterFrameRef.current = onEnterFrame;

  useEffect(() => {
    if (lottieRef.current) {
      lottieRef.current.setSpeed(speed);
    }
    if (!reportedRef.current && onLoaded) {
      reportedRef.current = true;
      const fr = ANIMATION_DATA.fr || 60;
      const ip = ANIMATION_DATA.ip || 0;
      const op = ANIMATION_DATA.op || 240;
      onLoaded(Math.max(1, (op - ip) / fr / speed));
    }
  }, [speed, onLoaded]);

  return (
    <div
      className={className}
      style={{ transform: 'translateZ(0)', willChange: 'transform' }}
    >
      <Lottie
        lottieRef={lottieRef}
        animationData={ANIMATION_DATA}
        loop={loop}
        autoplay
        rendererSettings={{
          preserveAspectRatio: 'xMidYMid meet',
          progressiveLoad: false,
        }}
        onComplete={onComplete}
        onEnterFrame={(e) => {
          const cb = onEnterFrameRef.current;
          if (!cb) return;
          const ev = e as { currentTime?: number; totalTime?: number };
          if (ev.totalTime && ev.totalTime > 0 && typeof ev.currentTime === 'number') {
            cb(Math.min(1, Math.max(0, ev.currentTime / ev.totalTime)));
          }
        }}
        className="w-full h-full"
      />
    </div>
  );
};
