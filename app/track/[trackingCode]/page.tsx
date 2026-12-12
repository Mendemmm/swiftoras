'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { useParams } from 'next/navigation';
import { firebaseDb } from '../../lib/firebase';
import { PageLoader } from '../../ui/loading-dots';
import { isTrackingNumber, type Shipment, type TrackingEvent, type TrackingPoint } from '../../shipments/data';
import { Tracking } from '../../shipments/[id]/tracking';

export default function PublicTrackingPage() {
  const params = useParams<{ trackingCode: string }>();
  let trackingCode = '';
  try { trackingCode = decodeURIComponent(params.trackingCode ?? '').trim().toUpperCase(); } catch { trackingCode = ''; }
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [events, setEvents] = useState<TrackingEvent[]>([]);
  const [locations, setLocations] = useState<TrackingPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isTrackingNumber(trackingCode)) {
      setLoading(false);
      setError('Enter a valid Swiftora tracking number.');
      return;
    }
    setLoading(true);
    setError('');
    const db = firebaseDb();
    const stopShipment = onSnapshot(
      doc(db, 'public_shipments', trackingCode),
      snapshot => {
        if (!snapshot.exists()) {
          setShipment(null);
          setError('This shipment is not available for public tracking.');
        } else {
          setShipment({ id: snapshot.id, ...snapshot.data() } as Shipment);
          setError('');
        }
        setLoading(false);
      },
      () => { setLoading(false); setError('This shipment could not be loaded. Check the tracking code and try again.'); },
    );
    const stopEvents = onSnapshot(
      collection(db, 'public_shipments', trackingCode, 'events'),
      snapshot => setEvents(snapshot.docs.map(item => ({ id: item.id, ...item.data() } as TrackingEvent)).sort((a, b) => String(a.occurred_at ?? '').localeCompare(String(b.occurred_at ?? '')))),
      () => setEvents([]),
    );
    const stopLocations = onSnapshot(
      query(collection(db, 'public_shipments', trackingCode, 'locations'), orderBy('recorded_at', 'asc'), limit(300)),
      snapshot => setLocations(snapshot.docs.map(item => ({ ...item.data() } as TrackingPoint)).filter(item => Number.isFinite(item.latitude) && Number.isFinite(item.longitude) && typeof item.recorded_at === 'string')),
      () => setLocations([]),
    );
    return () => { stopShipment(); stopEvents(); stopLocations(); };
  }, [trackingCode]);

  if (loading) return <PageLoader label="Loading public tracking" />;
  if (error || !shipment) {
    return (
      <section className="tracking gutter min-h-svh" aria-labelledby="public-tracking-error">
        <h1 className="main-heading" id="public-tracking-error">Tracking unavailable</h1>
        <p className="dashboard-state" role="alert">{error || 'This tracking code is not available.'}</p>
        <Link className="primary-button mt-5" href="/track">Track another shipment</Link>
      </section>
    );
  }
  return <Tracking shipment={shipment} events={events} locations={locations} staff={false} publicView />;
}
