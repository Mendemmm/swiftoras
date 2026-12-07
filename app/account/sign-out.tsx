'use client';

import { useState } from 'react';
import { signOut as firebaseSignOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { firebaseAuth } from '../lib/firebase';
import { useToast } from '../ui/site-feedback';

export function SignOut() {
  const router = useRouter();
  const { showToast } = useToast();
  const [pending, setPending] = useState(false);
  return (
    <button className="primary-button" type="button" disabled={pending} onClick={async () => {
      setPending(true);
      try {
        await firebaseSignOut(firebaseAuth());
        router.replace('/auth/sign-in?notice=signed-out');
      } catch {
        showToast('Sign out could not be completed. Try again.', 'error');
      } finally {
        setPending(false);
      }
    }}>{pending ? 'Signing out…' : 'Sign out'}</button>
  );
}
