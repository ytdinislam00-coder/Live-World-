import { Download, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Language } from '../types/telemetry';

export function PWAInstallButton({
  lang,
  variant = 'panel',
}: {
  lang: Language;
  variant?: 'panel' | 'floating';
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const label =
    variant === 'floating'
      ? lang === 'bn'
        ? 'ইনস্টল করুন'
        : 'Install'
      : lang === 'bn'
        ? 'অ্যাপ ইনস্টল করুন'
        : 'Install App';

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  const buttonClass =
    variant === 'floating'
      ? isInstallable
        ? 'inline-flex items-center gap-2 rounded-md border border-cyan-400/80 bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-black/40 transition-colors hover:bg-cyan-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300'
        : 'inline-flex items-center gap-2 rounded-md border border-cyan-500/65 bg-[#0A1320]/95 px-3.5 py-2 text-xs font-semibold text-cyan-200 shadow-lg shadow-black/40 backdrop-blur-md transition-colors hover:border-cyan-400 hover:bg-cyan-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400'
      : isInstallable
        ? 'flex w-full items-center justify-center gap-2 rounded-md border border-cyan-500/60 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400'
        : 'flex w-full items-center justify-center gap-2 rounded-md border border-slate-700/90 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400';

  const button = (
    <button type="button" onClick={handleClick} className={buttonClass}>
      <Download className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </button>
  );

  return (
    <>
      {variant === 'floating' ? (
        <div className="absolute bottom-12 right-3 z-20 md:bottom-[88px]">{button}</div>
      ) : (
        button
      )}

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
            <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-slate-300">
              {isIOS
                ? lang === 'bn'
                  ? '১. Safari-এর Share বাটনে ট্যাপ করুন।\n২. নিচে গিয়ে “Add to Home Screen” নির্বাচন করুন।'
                  : '1. Tap the Share button in Safari.\n2. Scroll down and select "Add to Home Screen".'
                : lang === 'bn'
                  ? '১. এই লিংকটি সরাসরি Google Chrome-এ খুলুন।\n২. উপরের ডানদিকে থ্রি-ডট (⋮) মেনুতে ক্লিক করুন।\n৩. “Install app” বা “Add to Home screen” নির্বাচন করুন।'
                  : '1. Open this link directly in Google Chrome.\n2. Click the three-dot (⋮) menu in the top-right corner.\n3. Select "Install app" or "Add to Home screen".'}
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
