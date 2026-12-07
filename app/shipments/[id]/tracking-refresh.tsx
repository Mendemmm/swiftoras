'use client';

import { useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { ShipmentStatus } from '../data';

const refreshInterval = 15_000;

export function TrackingRefresh({ status }: { status: ShipmentStatus }) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();

  useEffect(() => {
    if (status === 'Delivered' || refreshing) return;

    function refreshVisibleTracking() {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        startRefresh(() => router.refresh());
      }
    }

    const timer = window.setInterval(refreshVisibleTracking, refreshInterval);
    document.addEventListener('visibilitychange', refreshVisibleTracking);
    window.addEventListener('online', refreshVisibleTracking);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshVisibleTracking);
      window.removeEventListener('online', refreshVisibleTracking);
    };
  }, [refreshing, router, status]);

  return (
    <>
      <p className="sr-only" role="status">Shipment status: {status}</p>
      <button
        type="button"
        className="outline-link tracking-refresh"
        aria-disabled={refreshing}
        onClick={() => { if (!refreshing) startRefresh(() => router.refresh()); }}
      >
        {refreshing ? 'Checking for updates…' : 'Check for updates'}
      </button>
    </>
  );
}
