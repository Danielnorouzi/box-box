import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface InstallEvent extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

let deferred: InstallEvent | null = null;
let updateSW: ((reload?: boolean) => Promise<void>) | null = null;
const listeners = new Set<() => void>();
const ping = () => listeners.forEach(f => f());
let needRefresh = false;

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e as InstallEvent; ping(); });
  window.addEventListener('appinstalled', () => { deferred = null; ping(); });
  updateSW = registerSW({
    onNeedRefresh() { needRefresh = true; ping(); },
    // A home-screen app on a phone mostly resumes rather than reloads, so it would only notice a new version
    // after a full restart. Ask the server whenever the app comes back to the front, and hourly while open.
    onRegisteredSW(_url: string, reg: ServiceWorkerRegistration | undefined) {
      if (!reg) return;
      const check = () => { if (navigator.onLine !== false) void reg.update().catch(() => { /* offline: next time */ }); };
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
      window.setInterval(check, 60 * 60 * 1000);
    },
  }) ?? null;
}

export function usePwa() {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force(x => x + 1);
    listeners.add(f);
    return () => { listeners.delete(f); };
  }, []);
  const standalone = typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches;
  return {
    canInstall: !!deferred,
    standalone,
    install: async () => { if (!deferred) return; await deferred.prompt(); deferred = null; ping(); },
    needRefresh,
    refresh: () => updateSW?.(true),
  };
}
