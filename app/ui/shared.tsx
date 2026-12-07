import Link from 'next/link';
import type { ReactNode } from 'react';
import type { ShipmentStatus } from '../shipments/data';
import { Icon } from './icons';

export function ActionBar({ icon, children, href }: {
  icon: 'parcel' | 'route';
  children: ReactNode;
  href: string;
}) {
  return (
    <Link className="action-bar" href={href}>
      <span className="action-icon"><Icon name={icon} /></span>
      <span>{children}</span>
      <span className="chevrons" aria-hidden="true"><Icon name="chevron" /><Icon name="chevron" /><Icon name="chevron" /></span>
    </Link>
  );
}

export function Badge({ status }: { status: ShipmentStatus }) {
  return <span className={`badge${status === 'In Transit' ? ' badge-transit' : ''}`}>{status}</span>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}
