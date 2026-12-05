'use client';

import { useEffect } from 'react';

export function PwaRegistrar() {
  useEffect(() => {
    try {
      if (
        typeof window !== 'undefined' &&
        window.isSecureContext &&
        typeof navigator !== 'undefined' &&
        navigator.serviceWorker &&
        typeof navigator.serviceWorker.register === 'function' &&
        process.env.NODE_ENV === 'production'
      ) {
        navigator.serviceWorker
          .register('/sw.js')
          .catch((err) => console.warn('SW omitido:', err));
      }
    } catch {
      // En navegadores embebidos de iOS (Gmail/WhatsApp) o HTTP sin SSL,
      // omitimos silenciosamente el Service Worker para no romper la app.
    }
  }, []);

  return null;
}
