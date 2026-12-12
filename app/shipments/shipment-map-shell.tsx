'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { usePathname } from 'next/navigation';
import { firebaseAuth, firebaseDb } from '../lib/firebase';
import { Icon } from '../ui/icons';
import { ShipmentSearch } from './search';
import { GoogleMapSurface, type MapPadding, type RouteEndpoints, type UserPosition } from './google-tracking-map';
import type { TrackingEvent, TrackingPoint } from './data';

type SheetPosition = 'collapsed' | 'half' | 'expanded';

function trackingIdFromPath(pathname: string) {
  const match = pathname.match(/^\/(?:shipments|track)\/([^/]+)$/);
  return match && match[1] !== 'new' && match[1] !== 'orders' ? decodeURIComponent(match[1]) : '';
}

export function ShipmentMapShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const tracking = trackingIdFromPath(pathname);
  const publicTracking = pathname.startsWith('/track/');
  const isOrders = pathname.startsWith('/shipments/orders');
  const isHome = pathname === '/shipments';
  const mapView = isHome || isOrders || Boolean(tracking);
  const view = tracking ? 'tracking' : isOrders ? 'orders' : 'home';
  const [userId, setUserId] = useState('');
  const [points, setPoints] = useState<TrackingPoint[]>([]);
  const [eventPoints, setEventPoints] = useState<TrackingPoint[]>([]);
  const [routeEndpoints, setRouteEndpoints] = useState<RouteEndpoints | null>(null);
  const [userPosition, setUserPosition] = useState<UserPosition | null>(null);
  const [mapPadding, setMapPadding] = useState<MapPadding>({ top: 64, right: 48, bottom: 64, left: 438 });
  const [sheetPosition, setSheetPosition] = useState<SheetPosition>('half');
  const [recenterKey, setRecenterKey] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const panelRef = useRef<HTMLElement | null>(null);
  const dragStart = useRef<number | null>(null);

  useEffect(() => {
    if (publicTracking) { setUserId('public'); return;
    }
    return onAuthStateChanged(firebaseAuth(), user => setUserId(user?.uid ?? ''));
  }, [publicTracking]);

  useEffect(() => {
    setUserPosition(null);
    if (!mapView || publicTracking || !userId || typeof navigator === 'undefined' || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      position => setUserPosition({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        recorded_at: new Date(position.timestamp || Date.now()).toISOString(),
      }),
      () => setUserPosition(null),
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [mapView, publicTracking, userId]);

  useEffect(() => {
    // Start every mobile view at the half-open position so the map remains
    // visible on first load; users can drag or use the accessible toggle.
    setSheetPosition('half');
    setPoints([]);
    setEventPoints([]);
    setRouteEndpoints(null);
    if (typeof window !== 'undefined') {
      setSearchQuery(new URLSearchParams(window.location.search).get('q')?.trim() ?? '');
    }
    if (!tracking || !userId) return;
    const collectionRoot = publicTracking ? 'public_shipments' : 'shipments';
    const stopShipment = onSnapshot(
      doc(firebaseDb(), collectionRoot, tracking),
      snapshot => {
        const data = snapshot.data();
        const origin = data?.origin_coordinates;
        const destination = data?.destination_coordinates;
        setRouteEndpoints({
          origin: origin && Number.isFinite(Number(origin.latitude)) && Number.isFinite(Number(origin.longitude))
            ? { latitude: Number(origin.latitude), longitude: Number(origin.longitude) }
            : null,
          destination: destination && Number.isFinite(Number(destination.latitude)) && Number.isFinite(Number(destination.longitude))
            ? { latitude: Number(destination.latitude), longitude: Number(destination.longitude) }
            : null,
          freightType: typeof data?.freight_type === 'string' ? data.freight_type : null,
          status: typeof data?.status === 'string' ? data.status : null,
        });
      },
      () => setRouteEndpoints(null),
    );
    const stopLocations = onSnapshot(
      query(collection(firebaseDb(), collectionRoot, tracking, 'locations'), orderBy('recorded_at', 'asc'), limit(300)),
      snapshot => setPoints(snapshot.docs.map(item => ({ ...item.data() } as TrackingPoint)).filter(item => Number.isFinite(item.latitude) && Number.isFinite(item.longitude) && typeof item.recorded_at === 'string')),
      () => setPoints([]),
    );
    const stopEvents = onSnapshot(
      collection(firebaseDb(), collectionRoot, tracking, 'events'),
      snapshot => setEventPoints(snapshot.docs
        .map(item => ({ id: item.id, ...item.data() } as TrackingEvent))
        .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at))
        .flatMap(event => typeof event.latitude === 'number' && Number.isFinite(event.latitude)
          && typeof event.longitude === 'number' && Number.isFinite(event.longitude)
          ? [{ latitude: event.latitude, longitude: event.longitude, recorded_at: event.occurred_at, status: event.status }]
          : [])),
      () => setEventPoints([]),
    );
    return () => { stopShipment(); stopLocations(); stopEvents(); };
  }, [publicTracking, tracking, userId]);

  useEffect(() => {
    if (!mapView || !panelRef.current) return;
    const panel = panelRef.current;
    const updatePadding = () => {
      const rect = panel.getBoundingClientRect();
      const mobile = window.matchMedia('(max-width: 859px)').matches;
      const next: MapPadding = mobile
        ? { top: 76, right: 32, bottom: Math.round(rect.height + 24), left: 32 }
        : { top: 48, right: 48, bottom: Math.round(rect.height + 48), left: 48 };
      setMapPadding(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
    };
    updatePadding();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updatePadding);
    observer?.observe(panel);
    window.addEventListener('resize', updatePadding);
    return () => { observer?.disconnect(); window.removeEventListener('resize', updatePadding); };
  }, [mapView, sheetPosition]);

  if (!mapView) return <>{children}</>;

  const cycleSheet = () => setSheetPosition(current => current === 'collapsed' ? 'half' : current === 'half' ? 'expanded' : 'collapsed');
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    dragStart.current = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStart.current === null) return;
    const delta = event.clientY - dragStart.current;
    dragStart.current = null;
    if (Math.abs(delta) < 45) return;
    setSheetPosition(delta > 0 ? (sheetPosition === 'expanded' ? 'half' : 'collapsed') : (sheetPosition === 'collapsed' ? 'half' : 'expanded'));
  };

  return (
    <div className={`shipment-map-shell shipment-map-shell-${view}${publicTracking ? ' shipment-map-shell-public' : ''}`} data-sheet-position={sheetPosition}>
      <GoogleMapSurface points={points.length ? points : eventPoints} routeKey={tracking} recenterKey={recenterKey} mapPadding={mapPadding} userPosition={userPosition} routeEndpoints={routeEndpoints} />
      <div className="shipment-map-top-controls">
        {tracking ? <div className="shipment-map-selection"><Link className="shipment-map-back" href={publicTracking ? '/track' : '/shipments'} aria-label={publicTracking ? 'Track another shipment' : 'Back to shipments'}><Icon name="chevron" /></Link><div><span>{publicTracking ? 'Public tracking' : 'Tracking shipment'}</span><strong>{tracking}</strong></div></div> : isHome ? <ShipmentSearch key={searchQuery} query={searchQuery} /> : <div className="shipment-map-selection"><div><span>Swiftora operations</span><strong>Shipping orders</strong></div></div>}
      </div>
      <button className="shipment-map-recenter" type="button" onClick={() => setRecenterKey(value => value + 1)} aria-label="Recenter map"><Icon name="route" /></button>
      <section ref={panelRef} className="shipment-map-panel" aria-label={tracking ? 'Shipment details' : 'Shipment dashboard'}>
        <div className="shipment-sheet-handle" onPointerDown={onPointerDown} onPointerUp={onPointerUp} role="separator" aria-label="Drag shipment panel"><span /></div>
        <button className="shipment-sheet-toggle" type="button" onClick={cycleSheet} aria-label={`Set panel ${sheetPosition === 'expanded' ? 'collapsed' : 'expanded'}`}><Icon name={sheetPosition === 'expanded' ? 'chevron' : 'chevron'} /></button>
        <div className="shipment-map-panel-content">{children}</div>
      </section>
    </div>
  );
}
