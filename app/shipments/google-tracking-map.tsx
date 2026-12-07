'use client';

import { useEffect, useRef, useState } from 'react';
import type { TrackingPoint } from './data';

type LatLng = { lat: number; lng: number };
export type MapPadding = number | { top: number; right: number; bottom: number; left: number };
export type UserPosition = { latitude: number; longitude: number; accuracy: number; recorded_at: string };
type MapOptions = { center: LatLng; zoom: number; mapTypeControl?: boolean; streetViewControl?: boolean; fullscreenControl?: boolean; gestureHandling?: string };
type MapInstance = { fitBounds: (bounds: Bounds, padding?: MapPadding) => void; setCenter: (center: LatLng) => void; setZoom: (zoom: number) => void };
type Bounds = { extend: (point: LatLng) => void };
type LineInstance = { setMap: (map: MapInstance | null) => void };
type MarkerInstance = { setMap: (map: MapInstance | null) => void; setPosition?: (position: LatLng) => void };
type MapsApi = {
  Map: new (element: HTMLElement, options: MapOptions) => MapInstance;
  LatLngBounds: new () => Bounds;
  Polyline: new (options: { map: MapInstance; path: LatLng[]; geodesic: boolean; strokeColor: string; strokeOpacity: number; strokeWeight: number }) => LineInstance;
  SymbolPath?: { CIRCLE: number };
  Marker: new (options: { map: MapInstance; position: LatLng; title: string; label?: string; icon?: { path: number; scale: number; fillColor: string; fillOpacity: number; strokeColor: string; strokeWeight: number } }) => MarkerInstance;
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
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsApiKey)}&v=weekly`;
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

export function GoogleMapSurface({ points, routeKey, recenterKey, mapPadding = 80, userPosition }: { points: TrackingPoint[]; routeKey: string; recenterKey: number; mapPadding?: MapPadding; userPosition?: UserPosition | null }) {
  const mapElement = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapInstance | null>(null);
  const lineRef = useRef<LineInstance | null>(null);
  const markerRef = useRef<MarkerInstance | null>(null);
  const userMarkerRef = useRef<MarkerInstance | null>(null);
  const userCenteredRef = useRef(false);
  const fittedRoute = useRef('');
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
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsApiKey)}&v=weekly`;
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
    lineRef.current = null;
    markerRef.current = null;
    const path = points.map(point => ({ lat: point.latitude, lng: point.longitude }));
    if (path.length) {
      markerRef.current = new maps.Marker({ map, position: path[path.length - 1], title: 'Last known location', label: 'L' });
      // This is a breadcrumb of authorized GPS positions, not a guessed road
      // route. Road routing remains disabled until a routing source is added.
      if (path.length > 1) lineRef.current = new maps.Polyline({ map, path, geodesic: false, strokeColor: '#fe7e03', strokeOpacity: .85, strokeWeight: 4 });
    }
    // Do not mark a shipment as fitted until it has a usable point. Location
    // snapshots can arrive after the map is mounted; waiting here lets the
    // first authorized position frame the map instead of leaving it at the
    // service-area fallback.
    const paddingKey = typeof mapPadding === 'number' ? String(mapPadding) : JSON.stringify(mapPadding);
    const shouldCenterUser = Boolean(userPosition && !routeKey && !path.length && !userCenteredRef.current);
    const shouldFit = (routeKey !== fittedRoute.current && (path.length > 0 || !routeKey)) || recenterKey !== fittedRecenter.current || paddingKey !== fittedPaddingKey.current || shouldCenterUser;
    if (shouldFit) {
      if (path.length > 1) {
        const bounds = new maps.LatLngBounds();
        path.forEach(point => bounds.extend(point));
        map.fitBounds(bounds, mapPadding);
      } else if (path.length === 1) {
        map.setCenter(path[0]);
        map.setZoom(14);
      } else if (userPosition && !routeKey) {
        map.setCenter({ lat: userPosition.latitude, lng: userPosition.longitude });
        map.setZoom(15);
        userCenteredRef.current = true;
      } else if (!routeKey) {
        map.setCenter(serviceAreaCenter);
        map.setZoom(11);
      }
      if (path.length > 0 || !routeKey) {
        fittedRoute.current = routeKey;
        fittedRecenter.current = recenterKey;
        fittedPaddingKey.current = paddingKey;
      }
    }
  }, [mapPadding, points, recenterKey, routeKey, state, userPosition]);

  if (state === 'missing-key') return <div className="google-map-surface google-map-surface-error"><strong>Google Maps is not configured</strong><span>Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY and reload the app.</span></div>;
  if (state === 'error') return <div className="google-map-surface google-map-surface-error"><strong>Google Maps could not load</strong><span>Check the key, enabled APIs, billing, and authorized domains.</span></div>;
  return <div className="google-map-surface" ref={mapElement} role="application" aria-label="Swiftora shipment map"><span className="google-map-surface-loading">Loading Google Maps…</span></div>;
}
