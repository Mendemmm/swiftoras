import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '../../ui/icons';
import { ActionBar, Badge, Field } from '../../ui/shared';
import { formatDate, formatTime, nextStatus, type Shipment, type TrackingEvent } from '../data';
import type { TrackingPoint } from '../data';
import { LocationShare } from './location-share';
import { UpdateForm } from './update-form';
import { TrackingRefresh } from './tracking-refresh';

function EventTime({ value }: { value: string }) {
  return <time dateTime={value}>{formatDate(value)} · {formatTime(value)}</time>;
}

function contactName(contact: Shipment['sender']) {
  const name = [contact?.first_name, contact?.last_name].filter(Boolean).join(' ').trim();
  return name || 'Not provided';
}

export function Tracking({ shipment, events, locations, staff, publicView = false }: { shipment: Shipment; events: TrackingEvent[]; locations: TrackingPoint[]; staff: boolean; publicView?: boolean }) {
  const latest = events.at(-1);
  const next = nextStatus(shipment.status);
  const eventPoints = events.flatMap(event => (
    typeof event.latitude === 'number' && Number.isFinite(event.latitude)
      && typeof event.longitude === 'number' && Number.isFinite(event.longitude)
      ? [{ latitude: event.latitude, longitude: event.longitude, recorded_at: event.occurred_at, status: event.status }]
      : []
  ));
  const trackingPoints = locations.length ? locations : eventPoints;
  const latestLocation = trackingPoints.at(-1);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    refresh();
    const timer = window.setInterval(refresh, 30_000);
    return () => window.clearInterval(timer);
  }, [latestLocation?.recorded_at]);
  const locationStale = latestLocation ? now !== null && now - new Date(latestLocation.recorded_at).getTime() > 120_000 : false;
  const locationSource = locations.length ? (publicView ? 'published GPS' : 'authorized browser GPS') : eventPoints.length ? 'shipment event coordinates' : '';

  return (
    <section className="tracking gutter min-h-svh" aria-labelledby="tracking-title">
      <header className="screen-header">
        <Link className="circle-button back" href={publicView ? '/track' : '/shipments'} prefetch={false} aria-label={publicView ? 'Track another shipment' : 'Back to recent shipping'}><Icon name="chevron" /></Link>
        <h1 id="tracking-title">Tracking Shipment</h1>
      </header>
      <div className="tracking-overview">
      <article className="tracking-card" aria-label="Shipment details">
        <div className="latest-update">
          <div><p>Latest update</p>{latest && <EventTime value={latest.occurred_at} />}</div>
          <Badge status={shipment.status} />
        </div>
        <div className="order"><p>Tracking number</p><h2>{shipment.tracking_number}</h2></div>
        <dl className="fields tracking-fields grid grid-cols-2 gap-x-4">
          <Field label="From">{shipment.origin}</Field>
          <Field label="To">{shipment.destination}</Field>
          <Field label="Sender">{contactName(shipment.sender)}</Field>
          <Field label="Recipient">{contactName(shipment.recipient)}</Field>
          <Field label="Placed on"><time dateTime={shipment.created_at}>{formatDate(shipment.created_at)}</time></Field>
          <Field label="Estimated Date"><time dateTime={shipment.estimated_delivery}>{formatDate(shipment.estimated_delivery)}</time></Field>
          <div className="col-span-2"><dt>Package description</dt><dd>{shipment.description}</dd></div>
        </dl>
        {!staff && !publicView && <TrackingRefresh status={shipment.status} />}
      </article>
      <div className="mt-[18px]"><ActionBar icon="route" href="#live-tracking">Live Tracking</ActionBar></div>
      <section id="live-tracking" className="tracking-card live-tracking-card" aria-labelledby="live-tracking-title">
        <div className="live-tracking-heading"><div><p>Location status</p><h2 id="live-tracking-title">{latestLocation ? (locationStale ? 'Last known location' : 'Live location active') : 'Live location unavailable'}</h2></div><span className="location-unavailable">{latestLocation ? (locationStale ? 'Stale' : 'Live') : 'Unavailable'}</span></div>
        <p className="live-tracking-copy">{latestLocation ? `Latest ${locationSource} position recorded ${formatTime(latestLocation.recorded_at)}.` : 'This shipment has recorded milestone events, but no authorized GPS or vehicle tracker coordinates are connected.'}</p>
        <p className="live-tracking-source">{locations.length ? (publicView ? 'Source: published shipment GPS updates. The marker updates when a new position arrives.' : 'Source: authorized browser GPS updates. The marker updates when a new position arrives.') : eventPoints.length ? 'Source: shipment event coordinates. A continuous GPS source is not connected.' : 'Available source: published shipment events with status, timestamp, and optional text location.'}</p>
        <Link className="outline-link" href="#history">View recorded history</Link>
      </section>
      {publicView && <Link className="outline-link public-track-another" href="/track">Track another shipment</Link>}
      {staff && <LocationShare tracking={shipment.tracking_number} status={shipment.status} />}
      </div>
      <section id="history" className="tracking-card history-card" aria-labelledby="history-title" tabIndex={-1}>
        <h2 id="history-title">Tracking history</h2>
        {events.length ? (
          <ol className="history-list">
            {events.map(event => (
              <li key={event.id} className="history-event" data-latest={event.id === latest?.id || undefined}>
                <h3>{event.status}</h3>
                <EventTime value={event.occurred_at} />
                {event.location && <p className="history-location">{event.location}</p>}
                {event.note && <p className="history-note">{event.note}</p>}
              </li>
            ))}
          </ol>
        ) : <p className="history-note">No tracking events yet.</p>}
      </section>
      {staff && next && (
        <section className="tracking-card history-card" aria-labelledby="update-title">
          <h2 id="update-title">Update delivery progress</h2>
          <UpdateForm key={shipment.status} tracking={shipment.tracking_number} status={shipment.status} next={next} />
        </section>
      )}
    </section>
  );
}
