import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { serverClient } from '../../lib/session';
import { appOrigin } from '../../lib/supabase-config';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = appOrigin() ?? url.origin;
  const redirect = (path: string) => NextResponse.redirect(new URL(path, origin), { headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' } });
  const client = await serverClient();
  if (!client) return redirect('/auth/sign-in?notice=invalid-link');
  const type = url.searchParams.get('type');
  const hash = url.searchParams.get('token_hash');
  const code = url.searchParams.get('code');
  const recovery = type === 'recovery' || (Boolean(code) && url.searchParams.get('flow') === 'recovery');
  const result = hash && (type === 'email' || type === 'recovery') ? await client.auth.verifyOtp({ token_hash: hash, type }) :
    code ? await client.auth.exchangeCodeForSession(code) : null;
  if (!result?.data.user || result.error) return redirect(recovery ? '/auth/forgot-password?notice=invalid-link' : '/auth/sign-in?notice=invalid-link');

  const jar = await cookies();
  if (recovery) {
    jar.set('ogex-recovery', result.data.user.id, { httpOnly: true, secure: origin.startsWith('https:'), sameSite: 'lax', path: '/', maxAge: 15 * 60 });
    return redirect('/auth/reset-password');
  }
  jar.delete('ogex-recovery');
  return redirect('/shipments');
}
