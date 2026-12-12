'use client';

import { useEffect, useRef, useState } from 'react';
import type { ShipmentCoordinates, TrackingPoint } from './data';

type LatLng = { lat: number; lng: number };
export type MapPadding = number | { top: number; right: number; bottom: number; left: number };
export type UserPosition = { latitude: number; longitude: number; accuracy: number; recorded_at: string };
export type RouteEndpoints = { origin?: ShipmentCoordinates | null; destination?: ShipmentCoordinates | null; freightType?: string | null; status?: string | null };
type MapOptions = { center: LatLng; zoom: number; mapTypeControl?: boolean; streetViewControl?: boolean; fullscreenControl?: boolean; gestureHandling?: string };
type MapInstance = { fitBounds: (bounds: Bounds, padding?: MapPadding) => void; setCenter: (center: LatLng) => void; setZoom: (zoom: number) => void };
type Bounds = { extend: (point: LatLng) => void };
type LineInstance = { setMap: (map: MapInstance | null) => void; setPath?: (path: LatLng[]) => void };
type MarkerInstance = { setMap: (map: MapInstance | null) => void; setPosition?: (position: LatLng) => void };
type DirectionsResult = { routes?: Array<{ overview_path?: Array<{ lat: () => number; lng: () => number }> }> };
type MarkerIcon = { path: number; scale: number; fillColor: string; fillOpacity: number; strokeColor: string; strokeWeight: number };
type MapsApi = {
  Map: new (element: HTMLElement, options: MapOptions) => MapInstance;
  LatLngBounds: new () => Bounds;
  Polyline: new (options: { map: MapInstance; path: LatLng[]; geodesic: boolean; strokeColor: string; strokeOpacity: number; strokeWeight: number; icons?: Array<{ icon: { path: string; strokeColor: string; strokeOpacity: number; strokeWeight: number; scale: number }; offset: string; repeat: string }> }) => LineInstance;
  DirectionsService: new () => { route: (request: { origin: LatLng; destination: LatLng; travelMode: 'DRIVING' }, callback: (result: DirectionsResult | null, status: string) => void) => void };
  SymbolPath?: { CIRCLE: number };
  Marker: new (options: { map: MapInstance; position: LatLng; title: string; label?: string; icon?: MarkerIcon }) => MarkerInstance;
};

declare global {
  interface Window {
    google?: { maps: MapsApi };
  }
}

// A dedicated Maps key is preferred. The Firebase web key is accepted as a
// fallback because both are Google API keys, provided Maps JavaScript API is
// enabled and the key's application restrictions allow this hostname.
const mapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
  ?? process.env.NEXT_PUBLIC_MAPS_API_KEY
  ?? process.env.NEXT_PUBLIC_FIREBASE_API_KEY
  ?? '';
const scriptId = 'swiftora-google-maps-script';

function interpolateRoute(path: LatLng[], progress: number) {
  if (path.length < 2) return path[0];
  if (progress >= 1) return path[path.length - 1];
  const scaled = Math.max(0, progress) * (path.length - 1);
  const index = Math.min(path.length - 2, Math.floor(scaled));
  const fraction = scaled - index;
  return {
    lat: path[index].lat + (path[index + 1].lat - path[index].lat) * fraction,
    lng: path[index].lng + (path[index + 1].lng - path[index].lng) * fraction,
  };
}

function isMapsReady() {
  return typeof window !== 'undefined' && Boolean(window.google?.maps);
}

export function GoogleTrackingMap({ points, trackingNumber }: { points: TrackingPoint[]; trackingNumber: string }) {
  const mapElement = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing-key' | 'error'>('loading');

  useEffect(() => {
    if (!mapsApiKey) {
      setState('missing-key');
      return;
    }
    if (isMapsReady()) {
      setState('ready');
      return;
    }

    const existing = document.getElementById(scriptId) as HTMLScriptElement | null;
    const script = existing ?? document.createElement('script');
    const onLoad = () => setState(isMapsReady() ? 'ready' : 'error');
    const onError = () => setState('error');
    script.addEventListener('load', onLoad);
    script.addEventListener('error', onError);
    if (!existing) {
      script.id = scriptId;
      script.async = true;
      script.defer = true;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsApiKey)}&v=weekly&libraries=places`;
      document.head.appendChild(script);
    }
    return () => {
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onError);
    };
  }, []);

  useEffect(() => {
    if (state !== 'ready' || !mapElement.current || !points.length || !window.google?.maps) return;
    const maps = window.google.maps;
    const path = points.map(point => ({ lat: point.latitude, lng: point.longitude }));
    const map = new maps.Map(mapElement.current, {
      center: path[path.length - 1],
      zoom: 11,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      gestureHandling: 'cooperative',
    });
    const bounds = new maps.LatLngBounds();
    path.forEach(point => bounds.extend(point));
    if (path.length > 1) {
      map.fitBounds(bounds, 42);
    }
    new maps.Marker({ map, position: path[path.length - 1], title: `Last known location for ${trackingNumber}`, label: 'L' });
  }, [points, state, trackingNumber]);

  if (!points.length) {
    return <div className="google-map-state"><strong>Live location unavailable</strong><span>No authorized GPS coordinates have been recorded for this shipment.</span></div>;
  }
  if (state === 'missing-key') {
    return <div className="google-map-state"><strong>Google Maps is not configured</strong><span>Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to the environment and reload the app.</span></div>;
  }
  if (state === 'error') {
    return <div className="google-map-state"><strong>Google Maps could not load</strong><span>Check the API key, Maps JavaScript API, and authorized domains.</span></div>;
  }
  return <div className="google-map-canvas" ref={mapElement} role="img" aria-label={`Google map showing authorized tracking positions for ${trackingNumber}`}><span className="google-map-loading">Loading map…</span></div>;
}

const serviceAreaCenter = { lat: 6.5244, lng: 3.3792 };

export function GoogleMapSurface({ points, routeKey, recenterKey, mapPadding = 80, userPosition, routeEndpoints }: { points: TrackingPoint[]; routeKey: string; recenterKey: number; mapPadding?: MapPadding; userPosition?: UserPosition | null; routeEndpoints?: RouteEndpoints | null }) {
  const mapElement = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapInstance | null>(null);
  const lineRef = useRef<LineInstance | null>(null);
  const routeLineRef = useRef<LineInstance | null>(null);
  const markerRef = useRef<MarkerInstance | null>(null);
  const originMarkerRef = useRef<MarkerInstance | null>(null);
  const destinationMarkerRef = useRef<MarkerInstance | null>(null);
  const userMarkerRef = useRef<MarkerInstance | null>(null);
  const userCenteredRef = useRef(false);
  const fittedRoute = useRef('');
  const fittedEndpoints = useRef('');
  const fittedRecenter = useRef(0);
  const fittedPaddingKey = useRef('');
  const [state, setState] = useState<'loading' | 'ready' | 'missing-key' | 'error'>('loading');

  useEffect(() => {
    if (!mapsApiKey) { setState('missing-key'); return; }
    if (isMapsReady()) { setState('ready'); return; }
    const existing = document.getElementById(scriptId) as HTMLScriptElement | null;
    const script = existing ?? document.createElement('script');
    const onLoad = () => setState(isMapsReady() ? 'ready' : 'error');
    const onError = () => setState('error');
    script.addEventListener('load', onLoad);
    script.addEventListener('error', onError);
    if (!existing) {
      script.id = scriptId;
      script.async = true;
      script.defer = true;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsApiKey)}&v=weekly&libraries=places`;
      document.head.appendChild(script);
    }
    return () => {
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onError);
    };
  }, []);

  useEffect(() => {
    if (state !== 'ready' || !mapElement.current || !window.google?.maps || mapRef.current) return;
    mapRef.current = new window.google.maps.Map(mapElement.current, {
      center: serviceAreaCenter,
      zoom: 11,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      gestureHandling: 'greedy',
    });
  }, [state]);

  useEffect(() => {
    if (state !== 'ready' || !mapRef.current || !window.google?.maps) return;
    const map = mapRef.current;
    const maps = window.google.maps;
    routeLineRef.current?.setMap(null);
    routeLineRef.current = null;
    const origin = routeEndpoints?.origin;
    const destination = routeEndpoints?.destination;
    if (!origin || !destination) return;
    const directPath = [
      { lat: origin.latitude, lng: origin.longitude },
      { lat: destination.latitude, lng: destination.longitude },
    ];
    const delivered = routeEndpoints?.status === 'Delivered';
    const routeLine = new maps.Polyline({
      map,
      path: delivered ? directPath : [directPath[0], directPath[0]],
      geodesic: true,
      strokeColor: '#fe7e03',
      strokeOpacity: 0,
      strokeWeight: 0,
      icons: [{
        icon: { path: 'M 0,-1 0,1', strokeColor: '#fe7e03', strokeOpacity: 1, strokeWeight: 3, scale: 3 },
        offset: '0',
        repeat: '18px',
      }],
    });
    routeLineRef.current = routeLine;
    let animationPath = directPath;
    let cancelled = false;
    let frame = 0;
    let startedAt = performance.now();
    const duration = 18_000;
    const animate = (now: number) => {
      if (cancelled) return;
      if (!delivered) {
        const progress = ((now - startedAt) % duration) / duration;
        const position = interpolateRoute(animationPath, progress);
        if (position && routeLine.setPath) routeLine.setPath([animationPath[0], position]);
        frame = requestAnimationFrame(animate);
      }
    };
    if (!delivered) frame = requestAnimationFrame(animate);
    // Land freight gets an actual Google road route when the Directions API
    // returns one. The direct branded line remains visible immediately and is
    // the fallback for international or unavailable road routing.
    if (routeEndpoints?.freightType === 'Land Freight' && maps.DirectionsService) {
      new maps.DirectionsService().route({
        origin: directPath[0],
        destination: directPath[1],
        travelMode: 'DRIVING',
      }, (result, status) => {
        if (cancelled || status !== 'OK') return;
        const overviewPath = result?.routes?.[0]?.overview_path?.map(point => ({ lat: point.lat(), lng: point.lng() }));
        if (overviewPath?.length && routeLine.setPath) {
          animationPath = overviewPath;
          startedAt = performance.now();
          routeLine.setPath([overviewPath[0], overviewPath[0]]);
        }
      });
    }
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      routeLine.setMap(null);
      if (routeLineRef.current === routeLine) routeLineRef.current = null;
    };
  }, [routeEndpoints, state]);

  useEffect(() => {
    if (state !== 'ready' || !mapRef.current || !window.google?.maps) return;
    const map = mapRef.current;
    if (!userPosition) {
      userMarkerRef.current?.setMap(null);
      userMarkerRef.current = null;
      userCenteredRef.current = false;
      return;
    }
    const position = { lat: userPosition.latitude, lng: userPosition.longitude };
    if (userMarkerRef.current?.setPosition) {
      userMarkerRef.current.setPosition(position);
    } else {
      const dot = window.google.maps.SymbolPath?.CIRCLE;
      userMarkerRef.current = new window.google.maps.Marker({
        map,
        position,
        title: 'Your current location',
        ...(dot === undefined ? {} : { icon: { path: dot, scale: 8, fillColor: '#013173', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 3 } }),
      });
    }
  }, [state, userPosition]);

  useEffect(() => {
    if (state !== 'ready' || !mapRef.current || !window.google?.maps) return;
    const map = mapRef.current;
    const maps = window.google.maps;
    lineRef.current?.setMap(null);
    markerRef.current?.setMap(null);
    originMarkerRef.current?.setMap(null);
    destinationMarkerRef.current?.setMap(null);
    lineRef.current = null;
    markerRef.current = null;
    originMarkerRef.current = null;
    destinationMarkerRef.current = null;
    const path = points.map(point => ({ lat: point.latitude, lng: point.longitude }));
    const origin = routeEndpoints?.origin ? { lat: routeEndpoints.origin.latitude, lng: routeEndpoints.origin.longitude } : null;
    const destination = routeEndpoints?.destination ? { lat: routeEndpoints.destination.latitude, lng: routeEndpoints.destination.longitude } : null;
    const endpointPath = [origin, destination].filter((point): point is LatLng => Boolean(point));
    if (path.length) {
      markerRef.current = new maps.Marker({ map, position: path[path.length - 1], title: 'Last known location', label: 'L' });
      // This breadcrumb is made only from authorized GPS positions. The
      // separate DirectionsRenderer above supplies a road route when the
      // shipment has verified pickup and destination coordinates.
      if (path.length > 1) lineRef.current = new maps.Polyline({ map, path, geodesic: false, strokeColor: '#fe7e03', strokeOpacity: .85, strokeWeight: 4 });
    }
    if (origin) originMarkerRef.current = new maps.Marker({ map, position: origin, title: 'Pickup location', label: 'P' });
    if (destination) destinationMarkerRef.current = new maps.Marker({ map, position: destination, title: 'Destination', label: 'D' });
    const framePath = [...endpointPath, ...path];
    // Do not mark a shipment as fitted until it has a usable point. Location
    // snapshots can arrive after the map is mounted; waiting here lets the
    // first authorized position frame the map instead of leaving it at the
    // service-area fallback.
    const paddingKey = typeof mapPadding === 'number' ? String(mapPadding) : JSON.stringify(mapPadding);
    const endpointsKey = JSON.stringify(routeEndpoints ?? null);
    const shouldCenterUser = Boolean(userPosition && !routeKey && !framePath.length && !userCenteredRef.current);
    const shouldFit = (routeKey !== fittedRoute.current && (framePath.length > 0 || !routeKey)) || endpointsKey !== fittedEndpoints.current || recenterKey !== fittedRecenter.current || paddingKey !== fittedPaddingKey.current || shouldCenterUser;
    if (shouldFit) {
      if (framePath.length > 1) {
        const bounds = new maps.LatLngBounds();
        framePath.forEach(point => bounds.extend(point));
        map.fitBounds(bounds, mapPadding);
      } else if (framePath.length === 1) {
        map.setCenter(framePath[0]);
        map.setZoom(14);
      } else if (userPosition && !routeKey) {
        map.setCenter({ lat: userPosition.latitude, lng: userPosition.longitude });
        map.setZoom(15);
        userCenteredRef.current = true;
      } else if (!routeKey) {
        map.setCenter(serviceAreaCenter);
        map.setZoom(11);
      }
      if (framePath.length > 0 || !routeKey) {
        fittedRoute.current = routeKey;
        fittedEndpoints.current = endpointsKey;
        fittedRecenter.current = recenterKey;
        fittedPaddingKey.current = paddingKey;
      }
    }
  }, [mapPadding, points, recenterKey, routeEndpoints, routeKey, state, userPosition]);

  if (state === 'missing-key') return <div className="google-map-surface google-map-surface-error"><strong>Google Maps is not configured</strong><span>Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY and reload the app.</span></div>;
  if (state === 'error') return <div className="google-map-surface google-map-surface-error"><strong>Google Maps could not load</strong><span>Check the key, enabled APIs, billing, and authorized domains.</span></div>;
  return <div className="google-map-surface" ref={mapElement} role="application" aria-label="Swiftora shipment map"><span className="google-map-surface-loading">Loading Google Maps…</span></div>;
}
