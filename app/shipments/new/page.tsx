'use client';

import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { firebaseAuth, firebaseDb } from '../../lib/firebase';
import { Icon } from '../../ui/icons';
import { ShipmentForm } from './shipment-form';

export default function NewShipmentPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string>();
  const [staff, setStaff] = useState(false);
  const [requestId] = useState(() => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  });

  useEffect(() => onAuthStateChanged(firebaseAuth(), async user => {
    if (!user) { router.replace('/auth/sign-in'); return; }
    const profile = await getDoc(doc(firebaseDb(), 'profiles', user.uid));
    setUserId(user.uid);
    setStaff(profile.data()?.role === 'staff');
  }), [router]);

  return (
    <section className="form-screen create-shipment-page gutter min-h-svh" aria-labelledby="new-title">
      <div className="create-shipment-heading">
        <div>
          <button className="circle-button standalone-back" type="button" onClick={() => router.push('/shipments')} aria-label="Back to dashboard"><Icon name="chevron" /></button>
          <p className="workspace-kicker">Shipping operations</p>
          <h1 className="main-heading" id="new-title">Add Shipment</h1>
          <p>Create New Shipping Order</p>
        </div>
        <nav className="create-breadcrumbs" aria-label="Breadcrumb"><span>Dashboard</span><span aria-hidden="true">›</span><span>Shipping Orders</span><span aria-hidden="true">›</span><strong>Create Shipping</strong></nav>
      </div>
      {userId ? <ShipmentForm key={staff ? 'staff' : 'customer'} requestId={requestId} staffId={userId} staff={staff} /> : <p className="dashboard-state">Checking account access…</p>}
    </section>
  );
}
