import { useCallback, useSyncExternalStore } from 'react';

/** Chrome/Edge/Android fire this when the app can be installed; Safari never does. */
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

let deferredPrompt: InstallPromptEvent | null = null;
const installListeners = new Set<() => void>();
const notifyInstall = () => installListeners.forEach((l) => l());

/** Call once at start-up: registers the service worker (production builds only) and captures the install prompt. */
export function initPwa(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Keep the event so the app can offer its own "Install app" button instead of the browser's mini-bar.
    e.preventDefault();
    deferredPrompt = e as InstallPromptEvent;
    notifyInstall();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notifyInstall();
  });
  // No service worker in `npm run dev`: it would cache Vite's dev modules and confuse hot reload.
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('Service worker registration failed', err));
    });
  }
}

export function isStandalone(): boolean {
  return Boolean(window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone);
}

export function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** Whether the browser offered installation, and a function that shows its install dialog. */
export function useInstallPrompt() {
  const available = useSyncExternalStore(
    (cb) => {
      installListeners.add(cb);
      return () => installListeners.delete(cb);
    },
    () => deferredPrompt !== null,
    () => false,
  );
  const install = useCallback(async () => {
    const prompt = deferredPrompt;
    if (!prompt) return;
    deferredPrompt = null; // the event can only be used once
    notifyInstall();
    await prompt.prompt();
    await prompt.userChoice;
  }, []);
  return { available, install };
}

/** navigator.onLine, kept up to date. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener('online', cb);
      window.addEventListener('offline', cb);
      return () => {
        window.removeEventListener('online', cb);
        window.removeEventListener('offline', cb);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}
