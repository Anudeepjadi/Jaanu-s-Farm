import React from 'react';
import { Check, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Toast: React.FC = () => {
  const { toast } = useApp();
  if (!toast) return null;

  const styles =
    toast.variant === 'error'
      ? 'bg-red-800 text-white border-red-900'
      : toast.variant === 'success'
        ? 'bg-[#13361C] text-[#FBF6E9] border-[#5E8439]/40'
        : 'bg-[#4F3017] text-[#FBF6E9] border-[#B68B38]/40';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 md:top-20 left-1/2 -translate-x-1/2 z-[1400] px-4 pointer-events-none max-w-[92vw] animate-toast-in"
    >
      <div
        className={`${styles} border px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-lg flex items-center gap-2 whitespace-nowrap`}
      >
        {toast.variant === 'error' ? (
          <AlertCircle className="w-4 h-4 shrink-0" />
        ) : (
          <Check className="w-4 h-4 shrink-0 text-[#E6C97E]" />
        )}
        <span className="truncate max-w-[75vw]">{toast.text}</span>
      </div>
    </div>
  );
};
