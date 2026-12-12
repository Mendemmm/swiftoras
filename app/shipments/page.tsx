'use client';

import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { useRouter, useSearchParams } from 'next/navigation';
import { firebaseAuth, firebaseDb } from '../lib/firebase';
import type { Profile } from '../lib/session';
import type { ShipmentSummary, TrackingEvent } from './data';
import { Dashboard } from './dashboard';

const AUTH_TIMEOUT_MS = 12_000;
const DATA_TIMEOUT_MS = 15_000;
const EVENT_TIMEOUT_MS = 5_000;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string) {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), timeoutMs);
    promise.then(
      value => { window.clearTimeout(timer); resolve(value); },
      error => { window.clearTimeout(timer); reject(error); },
    );
  });
}

export default function ShipmentsPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [shipments, setShipments] = useState<ShipmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [authChecking, setAuthChecking] = useState(true);
  const [authTimedOut, setAuthTimedOut] = useState(false);
  const searchParams = useSearchParams();
  const queryText = searchParams.get('q')?.trim() ?? '';

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => {
      if (!active) return;
      setAuthChecking(false);
      setAuthTimedOut(true);
      setLoadError('Your sign-in session could not be verified. Check your connection and sign in again.');
    }, AUTH_TIMEOUT_MS);

    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = onAuthStateChanged(firebaseAuth(), current => {
        if (!active) return;
        window.clearTimeout(timeout);
        setAuthChecking(false);
        setAuthTimedOut(false);
        if (!current) { router.replace('/auth/sign-in'); return; }
        setLoadError('');
        setUser(current);
      });
    } catch {
      window.clearTimeout(timeout);
      setAuthChecking(false);
      setAuthTimedOut(true);
      setLoadError('Authentication could not be initialized. Check your connection and try again.');
    }

    return () => {
      active = false;
      window.clearTimeout(timeout);
      unsubscribe?.();
    };
  }, [router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    (async () => {
      const db = firebaseDb();
      // A direct document read is faster and more reliable than a one-item
      // collection query, especially on mobile connections.
      const profileSnapshot = await withTimeout(getDoc(doc(db, 'profiles', user.uid)), DATA_TIMEOUT_MS, 'Profile request timed out');
      const profileData = profileSnapshot.exists() ? profileSnapshot.data() : undefined;
      const accountName = String(profileData?.full_name ?? '').trim() || user.displayName?.trim() || user.email?.split('@')[0] || 'Swiftora customer';
      const nextProfile: Profile = { id: user.uid, email: user.email, full_name: accountName, role: profileData?.role === 'staff' ? 'staff' : 'customer', delivery_area: profileData?.delivery_area ?? '' };
      const shipmentQuery = nextProfile.role === 'staff'
        ? query(collection(db, 'shipments'))
        : query(collection(db, 'shipments'), where('customer_id', '==', user.uid));
      const shipmentSnapshot = await withTimeout(getDocs(shipmentQuery), DATA_TIMEOUT_MS, 'Shipment request timed out');
      const nextShipments = shipmentSnapshot.docs
        .map(item => ({ id: item.id, ...item.data() } as ShipmentSummary))
        .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')));
      if (cancelled) return;

      // Render the dashboard as soon as the authorized shipment list is ready.
      // Event history is optional and must never hold the whole dashboard open.
      setProfile(nextProfile);
      setShipments(nextShipments);
      setLoading(false);

      await Promise.allSettled(nextShipments.map(async shipment => {
        try {
          const eventSnapshot = await withTimeout(getDocs(collection(db, 'shipments', shipment.id, 'events')), EVENT_TIMEOUT_MS, 'Event request timed out');
          const latest = eventSnapshot.docs
            .map(event => ({ id: event.id, ...event.data() } as TrackingEvent))
            .sort((a, b) => String(a.occurred_at ?? '').localeCompare(String(b.occurred_at ?? '')))
            .at(-1);
          if (!latest || cancelled) return;
          setShipments(current => current.map(item => item.id === shipment.id
            ? { ...item, latest_update: { status: latest.status, occurred_at: latest.occurred_at, location: latest.location, note: latest.note, latitude: latest.latitude, longitude: latest.longitude } }
            : item));
        } catch {
          // Event history is optional. Keep the shipment card usable when it
          // is unavailable or slow, and rely on the shipment record itself.
        }
      }));
    })().catch(() => {
      if (!cancelled) { setLoadError('Shipments could not be loaded. Check your connection and try again.'); setLoading(false); }
    });
    return () => { cancelled = true; };
  }, [user]);

  if (loadError) return <section className="dashboard gutter min-h-svh"><p className="dashboard-state" role="alert">{loadError}</p><button className="secondary-button" type="button" onClick={() => window.location.reload()}>Try again</button></section>;
  if (authChecking || (loading && !authTimedOut) || !profile) return <section className="dashboard gutter min-h-svh"><p className="dashboard-state" role="status">Loading shipments...</p></section>;
  return <Dashboard
    profile={profile}
    shipments={shipments}
    query={queryText}
    page={1}
    hasNext={false}
    onShipmentUpdated={(tracking, status) => setShipments(current => current.map(item => item.tracking_number === tracking ? { ...item, status } : item))}
  />;
}
