import Link from 'next/link';
import { redirect } from 'next/navigation';
import { session } from '../lib/session';
import { isTrackingNumber, shipmentUrl } from '../shipments/data';
import { Brand } from '../ui/brand';
import { TrackingForm } from '../ui/tracking-form';
import { brandName } from '../lib/brand';

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ number?: string }> }) {
  const { number: supplied } = await searchParams;
  const number = typeof supplied === 'string' ? supplied.trim().toUpperCase() : '';
  if (isTrackingNumber(number)) {
    const active = await session();
    redirect(active ? shipmentUrl(number) : `/auth/sign-in?tracking=${encodeURIComponent(number)}`);
  }
  return (
    <section className="track-lookup site-width" aria-labelledby="lookup-title">
      <Brand />
      <h1 className="main-heading" id="lookup-title">Track your shipment</h1>
      {supplied !== undefined && <p className="field-error" role="alert">Enter a {brandName} tracking number, such as OGX-10000001.</p>}
      <TrackingForm defaultValue={number.slice(0, 23)} />
      <Link className="outline-link" href="/">Back to home</Link>
    </section>
  );
}
