import React, { useState, useEffect } from 'react';
import { Download, Smartphone, X } from 'lucide-react';

const DISMISS_KEY = 'hunarmand_install_dismissed';

const InstallAppPrompt = () => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isIos, setIsIos] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua) && !window.MSStream;
    setIsIos(iosDevice);

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice?.outcome === 'accepted') {
      setIsInstalled(true);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  if (isInstalled || dismissed) return null;
  if (!deferredPrompt && !isIos) return null;

  return (
    <div className="fixed bottom-5 left-4 z-40 max-w-xs bg-white border border-emerald-200 shadow-xl rounded-2xl p-3 flex items-center gap-3 animate-fadeIn">
      <div className="w-10 h-10 rounded-xl bg-emerald-700 text-amber-300 flex items-center justify-center flex-shrink-0 shadow-sm">
        <Smartphone className="w-5 h-5" />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-xs font-extrabold text-slate-900 truncate">
          Hunarmand.pk App Install Karein
        </p>
        {deferredPrompt ? (
          <button
            type="button"
            onClick={handleInstallClick}
            className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold rounded-lg transition cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>Install on Mobile / PC</span>
          </button>
        ) : (
          <p className="text-[10px] text-slate-600 mt-0.5 leading-snug">
            iPhone: Safari mein <strong>Share</strong> → <strong>Add to Home Screen</strong> dabayein.
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer self-start"
        aria-label="Dismiss install prompt"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

export default InstallAppPrompt;
