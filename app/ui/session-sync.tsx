'use client';

import { useEffect } from 'react';

const signOutKey = 'ogex:sign-out';

export function SessionSync() {
  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === signOutKey) window.location.reload();
    }
    function onPageShow(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload();
    }
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, []);
  return null;
}

export function SignOutSignal() {
  useEffect(() => {
    try {
      window.localStorage.setItem(signOutKey, crypto.randomUUID());
    } catch {
      // Shared storage can be disabled by the browser.
    }
  }, []);
  return null;
}
