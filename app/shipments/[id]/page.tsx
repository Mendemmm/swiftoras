'use client';

import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, getDoc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { useParams, useRouter } from 'next/navigation';
import { firebaseAuth, firebaseDb } from '../../lib/firebase';
import { isTrackingNumber, type Shipment, type TrackingEvent, type TrackingPoint } from '../data';
import { Tracking } from './tracking';

export default function TrackingPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [events, setEvents] = useState<TrackingEvent[]>([]);
  const [locations, setLocations] = useState<TrackingPoint[]>([]);
  const [staff, setStaff] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => onAuthStateChanged(firebaseAuth(), async user => {
    if (!user) { setAuthenticated(false); router.replace(`/auth/sign-in?tracking=${encodeURIComponent(id)}`); return; }
    setAuthenticated(true);
    const profile = await getDoc(doc(firebaseDb(), 'profiles', user.uid));
    setStaff(profile.data()?.role === 'staff');
  }), [id, router]);

  useEffect(() => {
    if (!isTrackingNumber(id) || !authenticated) return;
    const stopShipment = onSnapshot(doc(firebaseDb(), 'shipments', id), snapshot => {
      if (!snapshot.exists()) { router.replace('/shipments'); return; }
      setShipment({ id: snapshot.id, ...snapshot.data() } as Shipment);
    });
    const stopEvents = onSnapshot(collection(firebaseDb(), 'shipments', id, 'events'), snapshot => {
      setEvents(snapshot.docs.map(item => ({ id: item.id, ...item.data() } as TrackingEvent)).sort((a, b) => a.occurred_at.localeCompare(b.occurred_at)));
    });
    const stopLocations = onSnapshot(query(collection(firebaseDb(), 'shipments', id, 'locations'), orderBy('recorded_at', 'asc'), limit(300)), snapshot => {
      setLocations(snapshot.docs.map(item => ({ ...item.data() } as TrackingPoint)).filter(item => Number.isFinite(item.latitude) && Number.isFinite(item.longitude) && typeof item.recorded_at === 'string'));
    });
    return () => { stopShipment(); stopEvents(); stopLocations(); };
  }, [authenticated, id, router]);

  if (!shipment) return <section className="tracking gutter min-h-svh"><p className="dashboard-state">Loading tracking…</p></section>;
  return <Tracking shipment={shipment} events={events} locations={locations} staff={staff} />;
}
