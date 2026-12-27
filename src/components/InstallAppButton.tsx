import React, { useEffect, useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X, CheckCircle2, ExternalLink } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface ApkInfo {
  available: boolean;
  filename: string;
  sizeMB: number;
  url: string;
}

interface InstallAppButtonProps {
  hidden?: boolean;
  placement?: 'auth' | 'home' | 'admin';
}

export const InstallAppButton: React.FC<InstallAppButtonProps> = ({
  hidden = false,
  placement = 'auth',
}) => {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [apkInfo, setApkInfo] = useState<ApkInfo | null>(null);
  const [downloadStarted, setDownloadStarted] = useState(false);

  const isIOS =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(window as unknown as { MSStream?: unknown }).MSStream;

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true ||
      (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() === true;
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setOpen(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    fetch('/api/apk-info')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ApkInfo | null) => {
        if (data) setApkInfo(data);
      })
      .catch(() => {
        setApkInfo(null);
      });

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (hidden || isInstalled || dismissed) return null;

  const handlePwaInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setOpen(false);
    }
  };

  const positionClass =
    placement === 'home'
      ? 'fixed bottom-[72px] left-1/2 -translate-x-1/2 md:bottom-4'
      : 'fixed bottom-4 left-1/2 -translate-x-1/2';

  return (
    <>
      <div className={`${positionClass} z-40 flex items-center rounded-full bg-[#13361C] text-[#FBF6E9] shadow-lg shadow-[#13361C]/30 border border-[#5E8439]/50 overflow-hidden`}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 pl-4 pr-3 py-2.5 text-xs font-semibold hover:bg-[#0E2915] transition-colors whitespace-nowrap"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Get App &middot; Android &amp; iPhone</span>
        </button>
        <button
          type="button"
          aria-label="Dismiss get app button"
          onClick={() => setDismissed(true)}
          className="pr-3 pl-1.5 py-2.5 text-[#FBF6E9]/70 hover:text-white hover:bg-[#0E2915] transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-[1500] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#FAF6EC] rounded-3xl border border-[#E3D7BC] shadow-2xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <BrandLogo size="sm" />
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#13361C] leading-tight">
                    Install Jaanu&apos;s Farm
                  </h2>
                  <p className="text-xs text-[#665B4B]">
                    Download straight from this server to your phone
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-full text-[#665B4B] hover:bg-[#EDE2C6] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Android APK direct download */}
            {apkInfo?.available && (
              <div className="bg-white rounded-2xl border border-[#E3D7BC] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-[#13361C]" />
                    <span className="text-sm font-bold text-[#13361C]">
                      Android App (.apk)
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-[#5E8439] bg-[#5E8439]/10 px-2 py-0.5 rounded-full tabular-nums">
                    {apkInfo.sizeMB.toFixed(1)} MB
                  </span>
                </div>
                <p className="text-xs text-[#665B4B] leading-relaxed">
                  Download the native Android APK directly and tap it to install. Allow
                  &ldquo;Install unknown apps&rdquo; if your phone asks.
                </p>
                <a
                  href={apkInfo.url}
                  download={apkInfo.filename}
                  onClick={() => setDownloadStarted(true)}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#13361C] text-[#FBF6E9] text-sm font-semibold hover:bg-[#0E2915] transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Android APK</span>
                </a>
                {downloadStarted && (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-[#5E8439]">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Download started — open {apkInfo.filename} when done.</span>
                  </p>
                )}
              </div>
            )}

            {/* PWA / iPhone install */}
            <div className="bg-white rounded-2xl border border-[#E3D7BC] p-4 space-y-3">
              <span className="text-sm font-bold text-[#13361C] block">
                {isIOS ? 'Install on iPhone (Safari)' : 'Install as Web App (Android & iPhone)'}
              </span>

              {deferredPrompt ? (
                <button
                  type="button"
                  onClick={() => void handlePwaInstall()}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#5E8439] text-white text-sm font-semibold hover:bg-[#4d6f2d] transition-colors"
                >
                  <PlusSquare className="w-4 h-4" />
                  <span>Add to Home Screen</span>
                </button>
              ) : isIOS ? (
                <ol className="text-xs text-[#665B4B] space-y-2 list-decimal list-inside">
                  <li>
                    Tap the <Share className="w-3.5 h-3.5 inline -mt-0.5 text-[#13361C]" />{' '}
                    <strong className="text-[#1B241C]">Share</strong> button in Safari.
                  </li>
                  <li>
                    Scroll down and tap <strong className="text-[#1B241C]">Add to Home Screen</strong>.
                  </li>
                  <li>
                    Tap <strong className="text-[#1B241C]">Add</strong> to place the icon on your phone.
                  </li>
                </ol>
              ) : (
                <p className="text-xs text-[#665B4B] leading-relaxed">
                  On Chrome, tap the <strong className="text-[#1B241C]">⋮</strong> menu and choose{' '}
                  <strong className="text-[#1B241C]">Install app</strong> or{' '}
                  <strong className="text-[#1B241C]">Add to Home screen</strong>. On iPhone Safari,
                  tap <strong className="text-[#1B241C]">Share → Add to Home Screen</strong>.
                </p>
              )}
            </div>

            <a
              href="/download"
              className="flex items-center justify-center gap-1.5 text-xs font-semibold text-[#4F3017] hover:text-[#13361C] transition-colors"
            >
              <span>Open dedicated download page (/download)</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}
    </>
  );
};
