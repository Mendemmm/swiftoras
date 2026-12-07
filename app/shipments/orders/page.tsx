'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { firebaseAuth, firebaseDb } from '../../lib/firebase';
import type { Profile } from '../../lib/session';
import { Badge } from '../../ui/shared';
import { formatDate, formatTime, shipmentUrl, type ShipmentSummary, type TrackingEvent } from '../data';

type OrderShipment = ShipmentSummary & {
  description?: string;
  recipient?: { first_name?: string; last_name?: string };
  sender?: { first_name?: string; last_name?: string };
};

export default function ShippingOrdersPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [orders, setOrders] = useState<OrderShipment[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => onAuthStateChanged(firebaseAuth(), current => {
    if (!current) { router.replace('/auth/sign-in'); return; }
    setUser(current);
  }), [router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const db = firebaseDb();
      const profileSnapshot = await getDocs(query(collection(db, 'profiles'), where('__name__', '==', user.uid)));
      const profileData = profileSnapshot.docs[0]?.data();
      const nextProfile: Profile = { id: user.uid, email: user.email, full_name: profileData?.full_name ?? '', role: profileData?.role === 'staff' ? 'staff' : 'customer' };
      const shipmentQuery = nextProfile.role === 'staff' ? query(collection(db, 'shipments')) : query(collection(db, 'shipments'), where('customer_id', '==', user.uid));
      const snapshot = await getDocs(shipmentQuery);
      const nextOrders = await Promise.all(snapshot.docs.map(async item => {
        const order = { id: item.id, ...item.data() } as OrderShipment;
        try {
          const events = await getDocs(collection(db, 'shipments', item.id, 'events'));
          const latest = events.docs.map(event => ({ id: event.id, ...event.data() } as TrackingEvent)).sort((a, b) => a.occurred_at.localeCompare(b.occurred_at)).at(-1);
          if (latest) order.latest_update = { status: latest.status, occurred_at: latest.occurred_at, location: latest.location, note: latest.note, latitude: latest.latitude, longitude: latest.longitude };
        } catch { /* Keep the order visible without optional history. */ }
        return order;
      }));
      nextOrders.sort((a, b) => b.created_at.localeCompare(a.created_at));
      if (!cancelled) { setProfile(nextProfile); setOrders(nextOrders); setLoading(false); }
    })().catch(() => { if (!cancelled) { setError('Shipping orders could not be loaded.'); setLoading(false); } });
    return () => { cancelled = true; };
  }, [user]);

  const visibleOrders = useMemo(() => {
    const value = search.trim().toLowerCase();
    if (!value) return orders;
    return orders.filter(order => [order.tracking_number, order.origin, order.destination, order.status, order.sender?.first_name ?? '', order.sender?.last_name ?? '', order.recipient?.first_name ?? '', order.recipient?.last_name ?? ''].some(field => field.toLowerCase().includes(value)));
  }, [orders, search]);

  const copyOrders = async () => {
    await navigator.clipboard?.writeText(visibleOrders.map(order => order.tracking_number).join('\n'));
    setFeedback('Tracking numbers copied.');
  };
  const downloadCsv = () => {
    const csv = [['Order date', 'Shipment', 'Recipient', 'Shipping to', 'Shipper', 'Tracking number', 'Status'], ...visibleOrders.map(order => [formatDate(order.created_at), order.description ?? 'Shipment', `${order.recipient?.first_name ?? ''} ${order.recipient?.last_name ?? ''}`.trim(), order.destination, `${order.sender?.first_name ?? ''} ${order.sender?.last_name ?? ''}`.trim() || order.origin, order.tracking_number, order.status])].map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'swiftora-shipping-orders.csv'; anchor.click(); URL.revokeObjectURL(url);
  };

  if (loading || !profile) return <section className="orders-page site-width"><p className="dashboard-state">Loading shipping orders…</p></section>;
  if (error) return <section className="orders-page site-width"><p className="dashboard-state" role="alert">{error}</p></section>;
  return (
    <section className="orders-page site-width" aria-labelledby="orders-page-title">
      <header className="orders-page-heading"><div><p className="workspace-kicker">Operations desk</p><h1 id="orders-page-title">My Shipping Orders</h1><p>Manage and track every delivery in one place.</p></div><div className="orders-page-actions"><Link className="primary-button" href="/shipments/new">Create shipment</Link><Link className="outline-link" href="/shipments">Dashboard</Link></div></header>
      <div className="orders-toolbar"><div className="orders-export-actions"><button type="button" onClick={copyOrders}>Copy</button><button type="button" onClick={() => window.print()}>Print</button><button type="button" onClick={downloadCsv}>Excel</button><button type="button" onClick={() => window.print()}>PDF</button></div><label className="orders-search"><span className="sr-only">Search shipping orders</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search orders…" /><span aria-hidden="true">⌕</span></label></div>
      {feedback && <p className="orders-feedback" role="status">{feedback}</p>}
      <div className="orders-table-wrap">
        <table className="orders-table"><thead><tr><th>Order date</th><th>Shipment</th><th>Recipient</th><th>Shipping to</th><th>Shipper</th><th>Tracking #</th><th>Status</th><th /></tr></thead><tbody>{visibleOrders.map(order => <tr key={order.id}><td><time dateTime={order.created_at}>{formatDate(order.created_at)}</time></td><td className="orders-description">{order.description ?? 'Shipment'}</td><td>{`${order.recipient?.first_name ?? ''} ${order.recipient?.last_name ?? ''}`.trim() || '—'}</td><td>{order.destination}</td><td>{`${order.sender?.first_name ?? ''} ${order.sender?.last_name ?? ''}`.trim() || order.origin}</td><td><Link href={shipmentUrl(order.tracking_number)}>{order.tracking_number}</Link></td><td><Badge status={order.status} /></td><td><Link className="orders-view-link" href={shipmentUrl(order.tracking_number)}>View</Link></td></tr>)}</tbody></table>
        {!visibleOrders.length && <div className="orders-empty"><strong>{orders.length ? 'No matching orders' : 'No shipping orders yet'}</strong><p>{orders.length ? 'Try a different tracking number, destination, or status.' : 'Create your first shipment to see it listed here.'}</p>{!orders.length && <Link className="primary-button" href="/shipments/new">Create shipment</Link>}</div>}
      </div>
      <footer className="orders-footer"><span>Showing {visibleOrders.length} of {orders.length} orders</span><span className="orders-page-controls"><button type="button" disabled>‹</button><button type="button" disabled>›</button></span></footer>
    </section>
  );
}
