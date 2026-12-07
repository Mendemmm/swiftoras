'use client';

import { useRouter } from 'next/navigation';
import { useTransition, type FormEvent } from 'react';
import { Icon } from '../ui/icons';
import { dashboardUrl } from './data';

export function ShipmentSearch({ query }: { query: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get('q') ?? '').trim();
    startTransition(() => router.replace(dashboardUrl(value), { scroll: false }));
  }

  return (
    <>
      <form className="search-bar" action="/shipments" onSubmit={search} aria-label="Search shipments">
        <input type="search" name="q" defaultValue={query} placeholder="Search Shipping" aria-label="Search Shipping" maxLength={200} />
        <button className="search-submit" type="submit" aria-label="Search" disabled={pending}><Icon name="search" /></button>
      </form>
      {pending && <p className="dashboard-state" role="status">Searching shipments…</p>}
    </>
  );
}
