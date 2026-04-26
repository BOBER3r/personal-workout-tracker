import { useEffect } from 'react';

// Minimal local typing — TS DOM lib has WakeLockSentinel in newer libdom but we
// do not depend on it being present in the lib version configured for this project.
type WakeLockSentinel = { release(): Promise<void> };
type WakeLockAPI = { request(type: 'screen'): Promise<WakeLockSentinel> };

export function useWakeLock(): void {
  useEffect(() => {
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    const nav = navigator as Navigator & { wakeLock?: WakeLockAPI };
    if (!nav.wakeLock) return; // no-op on unsupported browsers (Safari iOS pre-16.4, jsdom, etc.)

    nav.wakeLock
      .request('screen')
      .then((s) => {
        if (cancelled) {
          void s.release().catch(() => {});
          return;
        }
        sentinel = s;
      })
      .catch(() => {
        // Swallow — request can reject if tab is not focused or API is restricted.
        // Must NOT call console.error here.
      });

    return () => {
      cancelled = true;
      if (sentinel) void sentinel.release().catch(() => {});
    };
  }, []);
}
