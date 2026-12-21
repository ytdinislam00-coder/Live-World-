import { Download, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Language } from '../types/telemetry';

export function PWAInstallButton({ lang }: { lang: Language }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const label = lang === 'bn' ? 'অ্যাপ ইনস্টল করুন' : 'Install App';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex w-full items-center justify-center gap-2 rounded-md border border-cyan-500/60 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>{label}</span>
      </button>
    );
  }

  // Fallback guide for browsers where Chrome three-dot menu / iOS Share is used
  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-700/90 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>{label}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-md border border-slate-700 bg-[#0D1320] p-5 text-slate-100">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-sm font-semibold">
                {lang === 'bn' ? 'অ্যাপটি ফোনে বা পিসিতে ইনস্টল করুন' : 'Install this app'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-300">
              {isIOS
                ? lang === 'bn'
                  ? '১. Safari-এর Share বাটনে ট্যাপ করুন।\n২. নিচে গিয়ে “Add to Home Screen” নির্বাচন করুন।'
                  : '1. Tap the Share button in Safari.\n2. Scroll down and select "Add to Home Screen".'
                : lang === 'bn'
                  ? '১. লিংকটি Google Chrome-এ খুলুন।\n২. উপরের ডানদিকে থ্রি-ডট (⋮) মেনুতে ক্লিক করুন।\n৩. “Install app” বা “Add to Home screen” নির্বাচন করুন।'
                  : '1. Open this link in Google Chrome.\n2. Click the three-dot (⋮) menu in the top-right corner.\n3. Select "Install app" or "Add to Home screen".'}
            </p>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-md bg-slate-800 py-2 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700"
            >
              {lang === 'bn' ? 'ঠিক আছে' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
