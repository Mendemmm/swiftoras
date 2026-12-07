'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { formPassword, formText, isEmail } from '../lib/form';
import { serverClient, session } from '../lib/session';
import { appOrigin } from '../lib/supabase-config';
import { isTrackingNumber, shipmentUrl } from '../shipments/data';
import { isFreightService, quoteUrl } from '../quotes/data';

export type AuthState = {
  fields?: Partial<Record<'name' | 'email' | 'password' | 'confirm', string>>;
  error?: string;
  message?: string;
};

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const email = formText(form, 'email').toLowerCase();
  const password = formPassword(form);
  if (!isEmail(email) || !password) {
    return { fields: { email: isEmail(email) ? undefined : 'Enter a valid email address.', password: password ? undefined : 'Enter your password.' } };
  }
  const client = await serverClient();
  if (!client) return { error: 'Sign-in is currently unavailable.' };
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === 'email_not_confirmed') return { error: 'Confirm your email before signing in.' };
    return { error: error.code === 'invalid_credentials' ? 'Email or password is incorrect.' : 'Sign-in failed. Try again.' };
  }
  (await cookies()).delete('ogex-recovery');
  revalidatePath('/', 'layout');
  const tracking = formText(form, 'tracking');
  const quote = formText(form, 'quote');
  redirect(isTrackingNumber(tracking) ? shipmentUrl(tracking) : quote === 'request' || isFreightService(quote) ? quoteUrl(quote) : '/shipments');
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const fullName = formText(form, 'name');
  const email = formText(form, 'email').toLowerCase();
  const password = formPassword(form);
  const fields: AuthState['fields'] = {};
  if (!fullName || fullName.length > 80) fields.name = 'Enter a name between 1 and 80 characters.';
  if (!isEmail(email)) fields.email = 'Enter a valid email address.';
  if (password.length < 8 || password.length > 72) fields.password = 'Use between 8 and 72 characters.';
  if (Object.keys(fields).length) return { fields };

  const client = await serverClient();
  const origin = appOrigin();
  if (!client || !origin) return { error: 'Registration is currently unavailable.' };
  const { data, error } = await client.auth.signUp({
    email, password, options: { data: { full_name: fullName }, emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) return { error: 'Registration failed. Try again.' };
  if (data.session) {
    revalidatePath('/', 'layout');
    redirect('/shipments');
  }
  return { message: 'Check your email for a link to confirm your account.' };
}

export async function requestReset(_: AuthState, form: FormData): Promise<AuthState> {
  const email = formText(form, 'email').toLowerCase();
  if (!isEmail(email)) return { fields: { email: 'Enter a valid email address.' } };
  const client = await serverClient();
  const origin = appOrigin();
  if (!client || !origin) return { error: 'Password recovery is currently unavailable.' };
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?flow=recovery` });
  if (error) return { error: 'The request could not be processed. Try again shortly.' };
  return { message: 'If an account exists for that email, a password reset link is on its way.' };
}

export async function resetPassword(_: AuthState, form: FormData): Promise<AuthState> {
  const password = formPassword(form);
  const confirm = formPassword(form, 'confirm');
  const fields: AuthState['fields'] = {};
  if (password.length < 8 || password.length > 72) fields.password = 'Use between 8 and 72 characters.';
  if (!confirm || confirm !== password) fields.confirm = 'Enter the same password again.';
  if (Object.keys(fields).length) return { fields };

  const active = await session();
  const jar = await cookies();
  if (!active || jar.get('ogex-recovery')?.value !== active.id) return { error: 'This reset session expired. Request a new link.' };
  const { error } = await active.client.auth.updateUser({ password });
  if (error) return { error: error.code === 'same_password' ? 'Choose a password different from your current password.' : 'The password could not be updated. Request a new link if the problem continues.' };
  jar.delete('ogex-recovery');
  const { error: signOutError } = await active.client.auth.signOut({ scope: 'local' });
  revalidatePath('/', 'layout');
  if (signOutError) redirect('/account?notice=password-updated');
  redirect('/auth/sign-in?notice=password-updated');
}

export async function signOut(): Promise<AuthState> {
  const client = await serverClient();
  const { error } = client ? await client.auth.signOut({ scope: 'local' }) : { error: null };
  if (error && error.name !== 'AuthSessionMissingError') return { error: 'Sign-out failed. Try again.' };
  (await cookies()).delete('ogex-recovery');
  revalidatePath('/', 'layout');
  redirect('/auth/sign-in?notice=signed-out');
}
