import { collection, doc, runTransaction } from 'firebase/firestore';
import { firebaseAuth, firebaseDb } from '../lib/firebase';
import { nextStatus, publicPackageDescription, publicPlaceLabel, type ShipmentStatus } from './data';

export async function advanceShipmentStatus({ tracking, status, location = '', note = '' }: {
  tracking: string;
  status: ShipmentStatus;
  location?: string;
  note?: string;
}) {
  const user = firebaseAuth().currentUser;
  const next = nextStatus(status);
  if (!user || !next) throw new Error('status-unavailable');
  const db = firebaseDb();
  const shipmentRef = doc(db, 'shipments', tracking);
  const eventId = doc(collection(db, 'shipments', tracking, 'events')).id;
  const eventRef = doc(db, 'shipments', tracking, 'events', eventId);
  const publicShipmentRef = doc(db, 'public_shipments', tracking);
  const publicEventRef = doc(db, 'public_shipments', tracking, 'events', eventId);
  const occurredAt = new Date().toISOString();

  await runTransaction(db, async transaction => {
    const snapshot = await transaction.get(shipmentRef);
    if (!snapshot.exists() || snapshot.data().status !== status) throw new Error('changed');
    const current = snapshot.data();
    const publicOrigin = typeof current.public_origin === 'string' && current.public_origin.trim()
      ? current.public_origin
      : publicPlaceLabel(String(current.origin ?? ''), 'Origin');
    const publicDestination = typeof current.public_destination === 'string' && current.public_destination.trim()
      ? current.public_destination
      : publicPlaceLabel(String(current.destination ?? ''), 'Destination');
    const publicDescription = typeof current.public_description === 'string' && current.public_description.trim()
      ? current.public_description
      : publicPackageDescription(String(current.description ?? 'Shipment'));
    transaction.update(shipmentRef, { status: next, updated_at: occurredAt });
    transaction.set(eventRef, {
      status: next,
      occurred_at: occurredAt,
      location: location.trim() || null,
      note: note.trim() || `Status advanced to ${next} by operations.`,
      recorded_by: user.uid,
    });
    transaction.set(publicShipmentRef, {
      tracking_number: tracking,
      origin: publicOrigin,
      destination: publicDestination,
      description: publicDescription,
      freight_type: typeof current.freight_type === 'string' ? current.freight_type : null,
      origin_coordinates: current.origin_coordinates ?? null,
      destination_coordinates: current.destination_coordinates ?? null,
      estimated_delivery: String(current.estimated_delivery ?? ''),
      status: next,
      created_at: String(current.created_at ?? occurredAt),
      updated_at: occurredAt,
    });
    transaction.set(publicEventRef, {
      status: next,
      occurred_at: occurredAt,
      location: location.trim() ? publicPlaceLabel(location, '') || null : null,
      note: note.trim() || `Status advanced to ${next} by operations.`,
    });
  });
  return next;
}
