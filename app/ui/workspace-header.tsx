'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { firebaseAuth, firebaseDb } from '../lib/firebase';
import { Brand } from './brand';
import { Icon } from './icons';
import { useToast } from './site-feedback';

export function WorkspaceHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => onAuthStateChanged(firebaseAuth(), user => {
    if (!user) return;
    getDoc(doc(firebaseDb(), 'profiles', user.uid)).then(snapshot => {
      const fullName = String(snapshot.data()?.full_name ?? user.displayName ?? '').trim();
      setName(fullName.split(/\s+/)[0] || 'Account');
    }).catch(() => setName('Account'));
  }), []);

  const logout = async () => {
    setBusy(true);
    try {
      await signOut(firebaseAuth());
      router.replace('/auth/sign-in?notice=signed-out');
    } catch {
      showToast('Sign out could not be completed. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const isDashboard = pathname === '/shipments';
  const isOrders = pathname.startsWith('/shipments/orders');
  const isProfile = pathname.startsWith('/account');

  return (
    <header className="workspace-header">
      <div className="workspace-header-inner site-width">
        <Brand />
        <nav className="workspace-nav" aria-label="Workspace navigation">
          <Link className={isDashboard ? 'is-active' : undefined} href="/shipments"><Icon name="dashboard" />Dashboard</Link>
          <Link href="/shipments/new"><Icon name="parcel" />Create Shipment</Link>
          <Link className={isOrders ? 'is-active' : undefined} href="/shipments/orders"><Icon name="truck" />Shipping Orders</Link>
          <Link href="/shipments#notifications"><Icon name="bell" />Notifications</Link>
        </nav>
        <div className="workspace-header-actions">
          <Link className={`workspace-account${isProfile ? ' is-active' : ''}`} href="/account"><span className="workspace-avatar" aria-hidden="true">{name.slice(0, 1).toUpperCase() || 'S'}</span><span>{name || 'My Profile'}</span></Link>
          <button type="button" className="workspace-logout" onClick={logout} disabled={busy}><Icon name="logout" />{busy ? 'Logging out…' : 'Logout'}</button>
        </div>
      </div>
    </header>
  );
}
