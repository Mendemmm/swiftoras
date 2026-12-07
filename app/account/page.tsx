'use client';

import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { firebaseAuth, firebaseDb } from '../lib/firebase';
import { AccountNav } from '../ui/account-nav';
import { Field } from '../ui/shared';
import { SignOut } from './sign-out';

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<{ full_name?: string; role?: string }>();

  useEffect(() => onAuthStateChanged(firebaseAuth(), current => {
    if (!current) { router.replace('/auth/sign-in'); return; }
    setUser(current);
    getDoc(doc(firebaseDb(), 'profiles', current.uid)).then(snapshot => setProfile(snapshot.data()));
  }), [router]);

  if (!user) return <section className="dashboard gutter min-h-svh"><p className="dashboard-state">Loading account…</p></section>;
  const staff = profile?.role === 'staff';
  const displayName = profile?.full_name?.trim() || user.displayName || 'Swiftora customer';
  const firstName = displayName.split(/\s+/)[0];
  return (
    <section className="dashboard gutter min-h-svh" aria-labelledby="account-title">
      <header className="profile-header">
        <div className="profile-avatar" aria-hidden="true">{firstName.slice(0, 1).toUpperCase()}</div>
        <div className="profile-copy"><p>Hi {firstName},</p><span className="profile-role">{staff ? 'Operations staff' : 'Swiftora account'}</span></div>
        <button className="circle-button profile-alert" type="button" aria-label="Notifications"><span aria-hidden="true">•</span></button>
      </header>
      <h1 className="main-heading profile-title" id="account-title">Your Profile</h1>
      <article className="profile-card shipment-card">
        <div className="profile-card-heading"><div className="profile-avatar profile-avatar-large" aria-hidden="true">{firstName.slice(0, 1).toUpperCase()}</div><div><h2>{displayName}</h2><p>{staff ? 'Operations staff' : 'Customer account'}</p></div></div>
        <dl className="fields grid break-words">
          <Field label="Email">{user.email || 'Unavailable'}</Field>
          <Field label="Account type">{staff ? 'Operations staff' : 'Customer'}</Field>
        </dl>
      </article>
      <div className="profile-actions" aria-label="Account actions">
        <div><span className="profile-action-icon" aria-hidden="true">✓</span><div><h2>Account security</h2><p>Your Firebase account is protected.</p></div></div>
        <div><span className="profile-action-icon" aria-hidden="true">↗</span><div><h2>Shipment activity</h2><p>View your recent deliveries and updates.</p></div></div>
      </div>
      <SignOut />
      <AccountNav staff={staff} current="account" />
    </section>
  );
}
