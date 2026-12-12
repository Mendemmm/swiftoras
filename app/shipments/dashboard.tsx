'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AccountNav } from '../ui/account-nav';
import { Icon } from '../ui/icons';
import { Badge, Field } from '../ui/shared';
import { brandName } from '../lib/brand';
import type { Profile } from '../lib/session';
import { dashboardUrl, formatDate, formatTime, shipmentUrl, statuses, type ShipmentSummary } from './data';
import { FleetMap } from './fleet-map';
import { ShipmentSearch } from './search';
import { ShipmentStatusControl } from './status-control';

type DashboardFilter = 'all' | 'active' | 'Delivered' | 'Packed';

function contactName(contact: ShipmentSummary['sender']) {
  const name = [contact?.first_name, contact?.last_name].filter(Boolean).join(' ').trim();
  return name || 'Not provided';
}

function ShipmentCard({ shipment }: { shipment: ShipmentSummary }) {
  const position = statuses.indexOf(shipment.status);
  return (
    <Link className="shipment-card" href={shipmentUrl(shipment.tracking_number)} prefetch={false} data-highlight={shipment.status === 'Delivered' || undefined} aria-labelledby={shipment.tracking_number}>
      <div className="shipment-heading flex items-start justify-between gap-1.5">
        <h2 id={shipment.tracking_number}>{shipment.tracking_number}</h2><Badge status={shipment.status} />
      </div>
      <dl className="fields grid grid-cols-2 gap-x-4">
        <Field label="From">{shipment.origin}</Field>
        <Field label="To">{shipment.destination}</Field>
        <Field label="Sender">{contactName(shipment.sender)}</Field>
        <Field label="Recipient">{contactName(shipment.recipient)}</Field>
        <Field label="Placed on"><time dateTime={shipment.created_at}>{formatDate(shipment.created_at)}</time></Field>
        <Field label="Estimated Date"><time dateTime={shipment.estimated_delivery}>{formatDate(shipment.estimated_delivery)}</time></Field>
      </dl>
      {shipment.latest_update && <p className="shipment-latest"><span>Latest update</span><strong>{shipment.latest_update.status}{shipment.latest_update.location ? ` · ${shipment.latest_update.location}` : ''}</strong><time dateTime={shipment.latest_update.occurred_at}>{formatTime(shipment.latest_update.occurred_at)}</time></p>}
      <ol className="milestones grid grid-cols-4" aria-label="Shipment progress">
        {statuses.map((label, index) => (
          <li key={label} className={index <= position ? 'reached' : undefined} aria-current={index === position ? 'step' : undefined}>
            <span className="milestone-dot" aria-hidden="true" /><span>{label}</span>
          </li>
        ))}
      </ol>
    </Link>
  );
}

export function Dashboard({ profile, shipments, query, page, hasNext, onShipmentUpdated }: {
  profile: Profile; shipments: ShipmentSummary[]; query: string; page: number; hasNext: boolean;
  onShipmentUpdated?: (tracking: string, status: ShipmentSummary['status']) => void;
}) {
  const staff = profile.role === 'staff';
  const displayName = profile.full_name?.trim() || profile.email?.split('@')[0] || 'Swiftora customer';
  const name = displayName.split(/\s+/)[0];
  const [greeting, setGreeting] = useState('Good day');
  const [statusFilter, setStatusFilter] = useState<DashboardFilter>('all');
  useEffect(() => {
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening');
  }, []);
  const active = shipments.filter(item => item.status !== 'Delivered');
  const delivered = shipments.filter(item => item.status === 'Delivered');
  const packed = shipments.filter(item => item.status === 'Packed');
  const searchValue = query.toLowerCase();
  const visibleShipments = shipments.filter(item => {
    const matchesSearch = !searchValue || [item.tracking_number, item.origin, item.destination, item.status, contactName(item.sender), contactName(item.recipient), item.latest_update?.location ?? '', item.latest_update?.note ?? ''].some(field => field.toLowerCase().includes(searchValue));
    const matchesStatus = statusFilter === 'all'
      ? true
      : statusFilter === 'active'
        ? item.status !== 'Delivered'
        : item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });
  const filters: Array<{ key: DashboardFilter; label: string; count: number; description: string }> = [
    { key: 'all', label: 'Total shipments', count: shipments.length, description: 'All tracked orders' },
    { key: 'active', label: 'Active shipments', count: active.length, description: 'Not yet delivered' },
    { key: 'Delivered', label: 'Delivered', count: delivered.length, description: 'Completed successfully' },
    { key: 'Packed', label: 'Awaiting pickup', count: packed.length, description: 'Packed and ready' },
  ];
  return (
    <section className="dashboard gutter min-h-svh" aria-labelledby="dashboard-title">
      <header className="dashboard-mobile-profile flex min-h-[49px] items-center gap-[11px]">
        <span className="circle-button" aria-hidden="true"><Icon name="account" /></span>
        <div className="profile-copy min-w-0">
          <p className="break-words">{name ? `Hi ${name},` : 'Welcome'}</p>
          {staff && <span className="profile-role">Operations staff</span>}
        </div>
      </header>
      <div className="workspace-overview">
        <div>
          <p className="workspace-kicker">{brandName} operations</p>
          <h1>{greeting}{name ? `, ${name}` : ''}</h1>
          <p>Keep every delivery moving with one clear view of your logistics network.</p>
        </div>
        <Link className="primary-button workspace-create" href="/shipments/new" prefetch={false}><Icon name="plus" />Create Shipment</Link>
      </div>
      <div className="workspace-stats" aria-label="Shipment summary">
        {filters.map(filter => <button key={filter.key} className={statusFilter === filter.key ? 'workspace-stat is-selected' : 'workspace-stat'} type="button" aria-pressed={statusFilter === filter.key} onClick={() => setStatusFilter(filter.key)}><span>{filter.label}</span><strong>{filter.count}</strong><small>{filter.description}</small></button>)}
      </div>
      <FleetMap shipment={visibleShipments[0]} />
      <div className="workspace-section-heading" id="orders">
        <div><p className="workspace-kicker">Live order desk</p><h2 id="dashboard-title">Recent Shipping</h2></div>
        <Link href="/shipments/orders" prefetch={false}>View all orders <span aria-hidden="true">→</span></Link>
      </div>
      <ShipmentSearch key={query} query={query} />
      {visibleShipments.length ? (
        <div className="shipment-grid mt-[18px] grid gap-[16px]">
          {visibleShipments.map(shipment => (
            <div className="shipment-card-wrap" key={shipment.id}>
              <ShipmentCard shipment={shipment} />
              {staff && <ShipmentStatusControl tracking={shipment.tracking_number} status={shipment.status} onSaved={status => onShipmentUpdated?.(shipment.tracking_number, status)} />}
            </div>
          ))}
        </div>
      ) : (
        <p className="dashboard-state" role="status">
          {shipments.length === 0 ? (staff ? 'No shipments have been created yet.' : 'No shipments have been assigned to your account yet.') : query ? 'No shipments match your search.' : statusFilter === 'Delivered' ? 'No delivered shipments yet.' : statusFilter === 'Packed' ? 'No shipments are awaiting pickup.' : 'No active shipments right now.'}
          {query && <Link href="/shipments" prefetch={false}>Clear search</Link>}
          {!query && statusFilter !== 'all' && <button type="button" onClick={() => setStatusFilter('all')}>Show all shipments</button>}
        </p>
      )}
      <aside className="workspace-notification" id="notifications" aria-label="Notifications">
        <div><span className="notification-dot" aria-hidden="true" /><div><strong>Shipment updates</strong><p>{active.length ? `${active.length} shipment${active.length === 1 ? '' : 's'} currently in motion.` : 'You are all caught up for now.'}</p></div></div>
        <Link href="/shipments/orders" prefetch={false}>Open orders</Link>
      </aside>
      {shipments.length > 0 && (page > 1 || hasNext) && (
        <nav className="auth-links" aria-label="Shipment pages">
          {page > 1 && <Link href={dashboardUrl(query, page - 1)} prefetch={false}>Previous</Link>}
          {hasNext && <Link href={dashboardUrl(query, page + 1)} prefetch={false}>Next</Link>}
        </nav>
      )}
      <AccountNav staff={staff} current={staff ? 'shipments' : 'home'} />
    </section>
  );
}
