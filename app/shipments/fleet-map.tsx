import Link from 'next/link';
import { Badge } from '../ui/shared';
import { formatTime, shipmentUrl, statuses, type ShipmentSummary, type TrackingPoint } from './data';
import { GoogleTrackingMap } from './google-tracking-map';

const routePoints = [
  { x: 72, y: 174 },
  { x: 188, y: 122 },
  { x: 310, y: 151 },
  { x: 430, y: 91 },
  { x: 556, y: 119 },
];

export function FleetMap({ shipment, locations }: { shipment?: ShipmentSummary; locations?: TrackingPoint[] }) {
  if (!shipment) {
    return <section className="fleet-map-card fleet-map-empty" aria-labelledby="fleet-map-title"><div className="fleet-map-heading"><div><p className="fleet-map-kicker">Live fleet map</p><h2 id="fleet-map-title">No route to display</h2></div><span className="fleet-map-chip">Awaiting shipment</span></div><p>Create or select a shipment to see its route progress here.</p></section>;
  }

  const position = Math.max(0, Math.min(statuses.indexOf(shipment.status), routePoints.length - 1));
  const marker = routePoints[position];
  const latest = shipment.latest_update;
  return (
    <section className="fleet-map-card" aria-labelledby="fleet-map-title">
      <div className="fleet-map-heading">
        <div><p className="fleet-map-kicker">Live fleet map</p><h2 id="fleet-map-title">Shipment route</h2></div>
        <Badge status={shipment.status} />
      </div>
      {locations !== undefined ? <GoogleTrackingMap points={locations} trackingNumber={shipment.tracking_number} /> : <div className="fleet-map-canvas">
        <svg viewBox="0 0 640 230" preserveAspectRatio="none" role="img" aria-label={`Route from ${shipment.origin} to ${shipment.destination}, currently ${shipment.status}`}>
          <path className="fleet-map-contour" d="M15 64 90 31l87 18 64-27 106 29 66-20 104 37 87-20 35 50-48 39 15 44-90 14-79-26-98 29-108-25-93 21-74-54Z" />
          <path className="fleet-map-grid-line" d="M28 173 164 38M102 207 245 18M190 220 350 14M283 220 456 21M383 220 553 34M481 223 625 85M13 102 634 102M7 145 631 145M78 195 605 195" />
          <path className="fleet-map-route-base" d="M72 174 C113 158 143 139 188 122 S267 139 310 151 S387 105 430 91 S507 112 556 119" />
          <path className="fleet-map-route-progress" pathLength="1" strokeDasharray={`${position / (routePoints.length - 1)} 1`} d="M72 174 C113 158 143 139 188 122 S267 139 310 151 S387 105 430 91 S507 112 556 119" />
          {routePoints.map((point, index) => <circle key={`${point.x}-${point.y}`} className={index <= position ? 'fleet-map-stop fleet-map-stop-reached' : 'fleet-map-stop'} cx={point.x} cy={point.y} r={index === position ? 8 : 5} />)}
          <g className="fleet-map-vehicle" transform={`translate(${marker.x - 12} ${marker.y - 26})`}><rect x="0" y="7" width="24" height="13" rx="3" /><path d="M4 7 8 2h8l4 5" /><circle cx="6" cy="22" r="3" /><circle cx="19" cy="22" r="3" /></g>
        </svg>
        <div className="fleet-map-label fleet-map-origin"><span>Origin</span><strong>{shipment.origin}</strong></div>
        <div className="fleet-map-label fleet-map-destination"><span>Destination</span><strong>{shipment.destination}</strong></div>
      </div>}
      <div className="fleet-map-meta"><div><span>Tracking</span><strong>{shipment.tracking_number}</strong></div><div><span>Latest recorded update</span><strong>{latest ? `${latest.status}${latest.location ? ` · ${latest.location}` : ''}` : 'No event recorded'}</strong>{latest && <time dateTime={latest.occurred_at}>{formatTime(latest.occurred_at)}</time>}</div><Link href={shipmentUrl(shipment.tracking_number)} prefetch={false}>Open tracking <span aria-hidden="true">→</span></Link></div>
      <p className="fleet-map-note">{locations !== undefined ? 'The map uses authorized GPS positions recorded for this shipment. The marker is the latest known position.' : 'Route progress is based on recorded shipment events. No GPS or vehicle tracker coordinates are currently connected.'}</p>
    </section>
  );
}
