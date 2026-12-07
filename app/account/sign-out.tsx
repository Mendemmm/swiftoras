'use client';

import { useState } from 'react';
import { signOut as firebaseSignOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { firebaseAuth } from '../lib/firebase';

export function SignOut() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button className="primary-button" type="button" disabled={pending} onClick={async () => {
      setPending(true);
      await firebaseSignOut(firebaseAuth());
      router.replace('/auth/sign-in?notice=signed-out');
    }}>{pending ? 'Signing out…' : 'Sign out'}</button>
  );
}
