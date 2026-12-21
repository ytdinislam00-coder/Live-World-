import { useEffect, useState } from 'react';
import type { Language } from '../types/telemetry';

export function OfflineIndicator({ lang }: { lang: Language }) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 rounded-md border border-amber-500/60 bg-[#1A1307]/95 px-3.5 py-2 text-xs font-medium text-amber-200 backdrop-blur-md">
      ▲ {lang === 'bn' ? 'অফলাইন মোড — সংরক্ষিত তথ্য দেখানো হচ্ছে' : 'Offline mode — showing cached assets'}
    </div>
  );
}
