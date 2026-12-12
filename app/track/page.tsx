import Link from 'next/link';
import { redirect } from 'next/navigation';
import { isTrackingNumber } from '../shipments/data';
import { Brand } from '../ui/brand';
import { TrackingForm } from '../ui/tracking-form';
import { brandName } from '../lib/brand';
import { PublicRateCalculator } from './public-rate-calculator';

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ number?: string }> }) {
  const { number: supplied } = await searchParams;
  const number = typeof supplied === 'string' ? supplied.trim().toUpperCase() : '';
  if (isTrackingNumber(number)) redirect(`/track/${number}`);
  return (
    <section className="track-lookup site-width" aria-labelledby="lookup-title">
      <div className="public-map-watermark" aria-hidden="true"><svg viewBox="0 0 1150 768" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="swiftora-plane-body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".45" stopColor="#d9e3ef" /><stop offset="1" stopColor="#879bb1" /></linearGradient><linearGradient id="swiftora-plane-wing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fe9b36" /><stop offset=".48" stopColor="#fe7e03" /><stop offset="1" stopColor="#a94900" /></linearGradient></defs><g className="public-map-aircraft" transform="scale(1.35)"><ellipse className="plane-shadow" cx="-1" cy="8" rx="22" ry="3" /><path className="plane-body" d="M-23 0 C-12 -2 4 -3 19 0 C4 3 -12 2 -23 0Z" /><path className="plane-wing" d="M-4 -1 L-13 -18 L-8 -16 L7 -1Z" /><path className="plane-wing" d="M-4 1 L-13 18 L-8 16 L7 1Z" /><path className="plane-tail" d="M-14 0 L-22 -9 L-17 -7 L-10 0Z" /><path className="plane-tail" d="M-14 0 L-22 9 L-17 7 L-10 0Z" /><path className="plane-window" d="M-4 -1 C2 -1 8 -1 12 0 C8 1 2 1 -4 1Z" /><animateMotion dur="11s" repeatCount="indefinite" rotate="auto" path="M478 443 C 535 380, 595 320, 665 275 S 850 222, 980 230" /></g></svg></div>
      <div className="track-lookup-content">
        <Brand />
        <h1 className="main-heading" id="lookup-title">Track your shipment</h1>
        {supplied !== undefined && <p className="field-error" role="alert">Enter a {brandName} tracking number, such as SFT-2026-000001.</p>}
        <TrackingForm defaultValue={number.slice(0, 23)} />
        <PublicRateCalculator />
        <Link className="outline-link" href="/">Back to home</Link>
      </div>
    </section>
  );
}
