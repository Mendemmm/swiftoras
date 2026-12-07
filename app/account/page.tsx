'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { firebaseAuth, firebaseDb } from '../lib/firebase';
import { AccountNav } from '../ui/account-nav';
import { PageLoader } from '../ui/loading-dots';
import { useToast } from '../ui/site-feedback';
import { Field } from '../ui/shared';
import { SignOut } from './sign-out';

export default function AccountPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<{ full_name?: string; role?: string }>();
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => {
      if (!active) return;
      setAuthLoading(false);
      setAuthError(true);
      showToast('Your session could not be verified. Sign in again to continue.', 'error');
    }, 12_000);
    let unsubscribe = () => {};
    try {
      unsubscribe = onAuthStateChanged(firebaseAuth(), current => {
        if (!active) return;
        window.clearTimeout(timeout);
        setAuthLoading(false);
        if (!current) { router.replace('/auth/sign-in'); return; }
        setUser(current);
        setProfileLoading(true);
        Promise.resolve().then(() => getDoc(doc(firebaseDb(), 'profiles', current.uid)))
          .then(snapshot => { if (active) setProfile(snapshot.data()); })
          .catch(() => { if (active) showToast('Your account details could not be loaded. Try again shortly.', 'error'); })
          .finally(() => { if (active) setProfileLoading(false); });
      });
    } catch {
      window.clearTimeout(timeout);
      setAuthLoading(false);
      setAuthError(true);
      showToast('Your session could not be initialized. Sign in again to continue.', 'error');
    }
    return () => { active = false; window.clearTimeout(timeout); unsubscribe(); };
  }, [router, showToast]);

  if (authError) return <section className="site-page-loader"><p className="dashboard-state" role="alert">Your account could not be loaded. <Link href="/auth/sign-in">Sign in again</Link>.</p></section>;
  if (authLoading || !user || profileLoading) return <PageLoader label="Loading account" />;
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
        <div><span className="profile-action-icon" aria-hidden="true">✓</span><div><h2>Account security</h2><p>Your account is protected.</p></div></div>
        <div><span className="profile-action-icon" aria-hidden="true">↗</span><div><h2>Shipment activity</h2><p>View your recent deliveries and updates.</p></div></div>
      </div>
      <SignOut />
      <AccountNav staff={staff} current="account" />
    </section>
  );
}
