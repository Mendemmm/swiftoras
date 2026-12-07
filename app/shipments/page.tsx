'use client';

import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { useRouter, useSearchParams } from 'next/navigation';
import { firebaseAuth, firebaseDb } from '../lib/firebase';
import type { Profile } from '../lib/session';
import type { ShipmentSummary, TrackingEvent } from './data';
import { Dashboard } from './dashboard';

export default function ShipmentsPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [shipments, setShipments] = useState<ShipmentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const searchParams = useSearchParams();
  const queryText = searchParams.get('q')?.trim() ?? '';

  useEffect(() => onAuthStateChanged(firebaseAuth(), current => {
    if (!current) { router.replace('/auth/sign-in'); return; }
    setUser(current);
  }), [router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    (async () => {
      const db = firebaseDb();
      const profileSnapshot = await getDocs(query(collection(db, 'profiles'), where('__name__', '==', user.uid)));
      const profileData = profileSnapshot.docs[0]?.data();
      const accountName = String(profileData?.full_name ?? '').trim() || user.displayName?.trim() || user.email?.split('@')[0] || 'Swiftora customer';
      const nextProfile: Profile = { id: user.uid, email: user.email, full_name: accountName, role: profileData?.role === 'staff' ? 'staff' : 'customer', delivery_area: profileData?.delivery_area ?? '' };
      const shipmentQuery = nextProfile.role === 'staff'
        ? query(collection(db, 'shipments'))
        : query(collection(db, 'shipments'), where('customer_id', '==', user.uid));
      const shipmentSnapshot = await getDocs(shipmentQuery);
      const nextShipments = await Promise.all(shipmentSnapshot.docs.map(async item => {
        const shipment = { id: item.id, ...item.data() } as ShipmentSummary;
        try {
          const eventSnapshot = await getDocs(collection(db, 'shipments', item.id, 'events'));
          const latest = eventSnapshot.docs
            .map(event => ({ id: event.id, ...event.data() } as TrackingEvent))
            .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))
            .at(-1);
          if (latest) shipment.latest_update = { status: latest.status, occurred_at: latest.occurred_at, location: latest.location, note: latest.note, latitude: latest.latitude, longitude: latest.longitude };
        } catch {
          // Keep the shipment visible when optional event history cannot be read.
        }
        return shipment;
      }));
      nextShipments.sort((a, b) => b.created_at.localeCompare(a.created_at));
      if (!cancelled) { setProfile(nextProfile); setShipments(nextShipments); setLoading(false); }
    })().catch(() => {
      if (!cancelled) { setLoadError('Shipments could not be loaded. Check your connection and try again.'); setLoading(false); }
    });
    return () => { cancelled = true; };
  }, [user]);

  if (loading || !profile) return <section className="dashboard gutter min-h-svh"><p className="dashboard-state" role="status">Loading shipments…</p></section>;
  if (loadError) return <section className="dashboard gutter min-h-svh"><p className="dashboard-state" role="alert">{loadError}</p><button className="secondary-button" type="button" onClick={() => window.location.reload()}>Try again</button></section>;
  return <Dashboard profile={profile} shipments={shipments} query={queryText} page={1} hasNext={false} />;
}
