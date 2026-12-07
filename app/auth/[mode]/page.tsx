import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FormFeedback } from '../../ui/forms';
import { Icon } from '../../ui/icons';
import { SignOutSignal } from '../../ui/session-sync';
import { Brand } from '../../ui/brand';
import { NoticeToast } from '../../ui/notice-toast';
import { isTrackingNumber } from '../../shipments/data';
import { isFreightService } from '../../quotes/data';
import { AuthForm, type AuthMode } from './auth-form';

const copy = {
  'sign-in': { heading: 'Sign in', submit: 'Sign in' },
  'sign-up': { heading: 'Create an account', submit: 'Create account' },
  'forgot-password': { heading: 'Forgot password', submit: 'Send reset link' },
  'reset-password': { heading: 'Reset password', submit: 'Update password' },
};

export default async function AuthPage({ params, searchParams }: {
  params: Promise<{ mode: string }>;
  searchParams: Promise<{ notice?: string; tracking?: string; quote?: string }>;
}) {
  const { mode: rawMode } = await params;
  if (!Object.hasOwn(copy, rawMode)) notFound();
  const mode = rawMode as AuthMode;
  const { heading, submit } = copy[mode];
  const { notice, tracking: requestedTracking, quote: requestedQuote } = await searchParams;
  const tracking = mode === 'sign-in' && typeof requestedTracking === 'string' && isTrackingNumber(requestedTracking) ? requestedTracking : undefined;
  const quote = mode === 'sign-in' && (requestedQuote === 'request' || isFreightService(requestedQuote)) ? requestedQuote : undefined;
  return (
    <section className="auth-screen auth-screen-clean min-h-svh" aria-labelledby="auth-title">
      <NoticeToast notice={notice} />
      <div className="auth-clean-brand"><div className="auth-clean-lockup"><Brand /></div></div>
      <Link className="circle-button auth-clean-back" href={mode === 'sign-in' ? '/' : '/auth/sign-in'} aria-label={mode === 'sign-in' ? 'Back to welcome' : 'Back to sign in'}><Icon name="chevron" /></Link>
      <div className="auth-glass auth-clean-form">
        <h1 className="main-heading" id="auth-title">{heading}</h1>
        {mode === 'sign-in' && <p className="auth-signin-copy">Create shipments and track your deliveries.</p>}
        {notice === 'invalid-link' && <FormFeedback error="This email link is invalid or expired." />}
        {notice === 'signed-out' && <><SignOutSignal /><FormFeedback message="You’re signed out." /></>}
        {notice === 'password-updated' && <FormFeedback message="Password updated. Sign in with your new password." />}
        {tracking && <p className="auth-tracking-note">Sign in to view shipment {tracking}.</p>}
        {quote && <p className="auth-tracking-note">Sign in to request a freight quote.</p>}
        <AuthForm key={mode} mode={mode} submit={submit} tracking={tracking} quote={quote} />
        {mode === 'sign-in' && (
          <div className="auth-signin-links"><span>New here? <Link href="/auth/sign-up">Create an account</Link></span></div>
        )}
      </div>
    </section>
  );
}
