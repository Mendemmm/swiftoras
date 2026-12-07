import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { supabaseConfig } from './supabase-config';
import { brandName } from './brand';

export type Profile = { id: string; email: string | null; full_name: string; role: 'staff' | 'customer'; delivery_area?: string };

export async function serverClient() {
  const jar = await cookies();
  const config = supabaseConfig();
  if (!config) return null;
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        try {
          for (const { name, value, options } of values) jar.set(name, value, options);
        } catch {
          // Server components receive refreshed cookies from the request proxy.
        }
      },
    },
  });
}

export const session = cache(async () => {
  const client = await serverClient();
  if (!client) return null;
  const { data } = await client.auth.getClaims();
  const id = data?.claims.sub;
  return id ? { client, id } : null;
});

export const requireProfile = cache(async () => {
  const active = await session();
  if (!active) redirect('/auth/sign-in');
  const { data, error } = await active.client.from('profiles').select('id,email,full_name,role').eq('id', active.id).single<Profile>();
  if (error || !data) throw new Error(`Could not load the ${brandName} account profile.`);
  return { client: active.client, profile: data };
});

export async function requireStaff() {
  const active = await requireProfile();
  if (active.profile.role !== 'staff') notFound();
  return active;
}
