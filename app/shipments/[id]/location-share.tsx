'use client';

import { useEffect, useRef, useState } from 'react';
import { collection, doc, writeBatch } from 'firebase/firestore';
import { firebaseAuth, firebaseDb } from '../../lib/firebase';
import type { ShipmentStatus } from '../data';

const minimumInterval = 15_000;
const minimumDistanceMeters = 15;

function distanceInMeters(latitudeA: number, longitudeA: number, latitudeB: number, longitudeB: number) {
  const radius = 6371e3;
  const latitudeDelta = (latitudeB - latitudeA) * Math.PI / 180;
  const longitudeDelta = (longitudeB - longitudeA) * Math.PI / 180;
  const a = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(latitudeA * Math.PI / 180) * Math.cos(latitudeB * Math.PI / 180) * Math.sin(longitudeDelta / 2) ** 2;
  return radius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function LocationShare({ tracking, status }: { tracking: string; status: ShipmentStatus }) {
  const [sharing, setSharing] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const watchId = useRef<number | null>(null);
  const lastSent = useRef<{ latitude: number; longitude: number; sentAt: number } | undefined>(undefined);

  useEffect(() => () => {
    if (watchId.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
  }, []);

  useEffect(() => {
    if (status !== 'Delivered' || watchId.current === null) return;
    navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    setSharing(false);
    setPending(false);
  }, [status]);

  const stopSharing = () => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    lastSent.current = undefined;
    setSharing(false);
    setPending(false);
    setMessage('Location sharing stopped.');
  };

  const startSharing = () => {
    setError('');
    setMessage('');
    if (status === 'Delivered') { setError('Delivered shipments no longer accept location updates.'); return; }
    if (!navigator.geolocation) { setError('This browser does not provide location services.'); return; }
    const user = firebaseAuth().currentUser;
    if (!user) { setError('Sign in again before sharing a location.'); return; }
    setPending(true);
    const sendPosition = async (position: GeolocationPosition) => {
      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;
      const now = Date.now();
      const previous = lastSent.current;
      if (previous && now - previous.sentAt < minimumInterval && distanceInMeters(previous.latitude, previous.longitude, latitude, longitude) < minimumDistanceMeters) return;
      try {
        const db = firebaseDb();
        const locationRef = doc(collection(db, 'shipments', tracking, 'locations'));
        const publicLocationRef = doc(db, 'public_shipments', tracking, 'locations', locationRef.id);
        const location = {
          status,
          latitude,
          longitude,
          accuracy: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null,
          heading: Number.isFinite(position.coords.heading ?? NaN) ? position.coords.heading : null,
          speed: Number.isFinite(position.coords.speed ?? NaN) ? position.coords.speed : null,
          recorded_at: new Date(position.timestamp || now).toISOString(),
          recorded_by: user.uid,
          source: 'browser',
        };
        const batch = writeBatch(db);
        batch.set(locationRef, location);
        batch.set(publicLocationRef, {
          status: location.status,
          latitude: location.latitude,
          longitude: location.longitude,
          accuracy: location.accuracy,
          heading: location.heading,
          speed: location.speed,
          recorded_at: location.recorded_at,
          source: location.source,
        });
        await batch.commit();
        lastSent.current = { latitude, longitude, sentAt: now };
        setPending(false);
        setSharing(true);
        setMessage(`Last location sent at ${new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Keep this page open while sharing.`);
      } catch (reason) {
        console.error('Location update failed', reason);
        setPending(false);
        setError('Location could not be sent. Check your connection and staff access.');
      }
    };
    const handleError = (reason: GeolocationPositionError) => {
      if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
      setPending(false);
      setSharing(false);
      setError(reason.code === reason.PERMISSION_DENIED ? 'Allow location access in your browser to start sharing.' : 'Your current location could not be read. Try again outdoors or near a window.');
    };
    watchId.current = navigator.geolocation.watchPosition(position => { void sendPosition(position); }, handleError, {
      enableHighAccuracy: true,
      maximumAge: 10_000,
      timeout: 20_000,
    });
  };

  return (
    <section className="location-share-card" aria-labelledby="location-share-title">
      <div>
        <p className="location-share-kicker">Browser GPS</p>
        <h2 id="location-share-title">{sharing ? 'Location sharing is on' : 'Share live location'}</h2>
        <p className="location-share-copy">Keep this page open while moving. Positions are sent approximately every 15 seconds or after 15 metres of movement.</p>
      </div>
      <button className={sharing ? 'secondary-button' : 'primary-button'} type="button" onClick={sharing ? stopSharing : startSharing} disabled={pending || status === 'Delivered'}>
        {pending ? 'Getting location…' : sharing ? 'Stop sharing' : 'Start sharing location'}
      </button>
      {message && <p className="form-message" role="status">{message}</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
    </section>
  );
}
