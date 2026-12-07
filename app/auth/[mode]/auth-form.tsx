'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  verifyPasswordResetCode,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { firebaseAuth, firebaseDb } from '../../lib/firebase';
import { FormFeedback, InputField } from '../../ui/forms';
import { useToast } from '../../ui/site-feedback';

export type AuthMode = 'sign-in' | 'sign-up' | 'forgot-password' | 'reset-password';

function PasswordField({ mode, value, onChange }: { mode: AuthMode; value: string; onChange: (value: string) => void }) {
  const [visible, setVisible] = useState(false);
  const label = mode === 'reset-password' ? 'New password' : 'Password';
  return <div className="input-field auth-password-field">
    <label htmlFor="password">{label}</label>
    <div className="auth-password-control">
      <input id="password" name="password" type={visible ? 'text' : 'password'} autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} value={value} onChange={event => onChange(event.target.value)} required />
      <button type="button" className="auth-password-toggle" onClick={() => setVisible(current => !current)} aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-5 9.5-5 9.5 5 9.5 5-3.4 5-9.5 5-9.5-5-9.5-5Z" /><circle cx="12" cy="12" r="2.4" /></svg>
      </button>
    </div>
  </div>;
}

export function AuthForm({ mode, submit, tracking, quote }: { mode: AuthMode; submit: string; tracking?: string; quote?: string }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    setPending(true);
    try {
      const auth = firebaseAuth();
      if (mode === 'sign-in') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        router.push(tracking ? `/shipments/${tracking}` : quote ? `/quotes?service=${quote}` : '/shipments');
      } else if (mode === 'sign-up') {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await setDoc(doc(firebaseDb(), 'profiles', credential.user.uid), {
          full_name: name.trim(), email: email.trim().toLowerCase(), role: 'customer', created_at: serverTimestamp(),
        });
        router.push('/shipments');
      } else if (mode === 'forgot-password') {
        await sendPasswordResetEmail(auth, email.trim(), { url: `${window.location.origin}/auth/reset-password` });
        setMessage('If an account exists for that email, a password reset link is on its way.');
        showToast('Password reset instructions sent.', 'success');
      } else {
        const code = new URLSearchParams(window.location.search).get('oobCode');
        if (!code) throw new Error('This reset link is invalid or expired.');
        await verifyPasswordResetCode(auth, code);
        await confirmPasswordReset(auth, code, password);
        router.push('/auth/sign-in?notice=password-updated');
      }
    } catch (reason) {
      const code = reason instanceof Error ? reason.message : '';
      const message = code.includes('auth/invalid-credential') || code.includes('auth/invalid-email') ? 'Email or password is incorrect.' : code.includes('auth/email-already-in-use') ? 'An account already exists with this email.' : code.includes('auth/weak-password') ? 'Use a stronger password with at least 6 characters.' : code || 'The request could not be completed. Try again.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submitForm} className="entry-form" noValidate>
      {tracking && <input type="hidden" name="tracking" value={tracking} />}
      {quote && <input type="hidden" name="quote" value={quote} />}
      {mode === 'sign-up' && <InputField label="Full name" name="name" autoComplete="name" value={name} onChange={event => setName(event.target.value)} required />}
      {mode !== 'reset-password' && <InputField label={mode === 'sign-in' ? 'Email address' : 'Email'} name="email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required />}
      {mode !== 'forgot-password' && (mode === 'sign-in' || mode === 'reset-password' ? <PasswordField mode={mode} value={password} onChange={setPassword} /> : <InputField label="Password" name="password" type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} required />)}
      {mode === 'reset-password' && <InputField label="Confirm new password" name="confirm" type="password" autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} required />}
      {mode === 'reset-password' && confirm && password !== confirm && <FormFeedback error="Enter the same password again." />}
      <FormFeedback error={error} message={message} />
      {mode === 'sign-in' && <Link className="auth-forgot-link" href="/auth/forgot-password">Forgot password?</Link>}
      <button className="primary-button" type="submit" disabled={pending || (mode === 'reset-password' && password !== confirm)}>{pending ? 'Please wait…' : submit}</button>
    </form>
  );
}
