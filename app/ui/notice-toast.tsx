'use client';

import { useEffect } from 'react';
import { useToast } from './site-feedback';

export function NoticeToast({ notice }: { notice?: string }) {
  const { showToast } = useToast();
  useEffect(() => {
    if (notice === 'signed-out') showToast('You are signed out.', 'success');
    if (notice === 'password-updated') showToast('Password updated. Sign in with your new password.', 'success');
    if (notice === 'invalid-link') showToast('This email link is invalid or expired.', 'error');
  }, [notice, showToast]);
  return null;
}
