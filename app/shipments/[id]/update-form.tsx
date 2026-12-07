'use client';

import { useState, type FormEvent } from 'react';
import { addDoc, collection, doc, runTransaction } from 'firebase/firestore';
import { firebaseAuth, firebaseDb } from '../../lib/firebase';
import { FormFeedback, InputField, TextField } from '../../ui/forms';
import type { ShipmentStatus } from '../data';

const nextStage: Record<ShipmentStatus, ShipmentStatus | undefined> = {
  Packed: 'Shipped', Shipped: 'In Transit', 'In Transit': 'Delivered', Delivered: undefined,
};

export function UpdateForm({ tracking, status, next }: { tracking: string; status: ShipmentStatus; next: ShipmentStatus }) {
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (location.length > 120 || note.length > 500) { setError('Use 120 characters for the location and 500 for the note.'); return; }
    const user = firebaseAuth().currentUser;
    if (!user || nextStage[status] !== next) { setError('This shipment is no longer available for an update.'); return; }
    setPending(true);
    try {
      const db = firebaseDb();
      const shipmentRef = doc(db, 'shipments', tracking);
      const occurredAt = new Date().toISOString();
      await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(shipmentRef);
        if (!snapshot.exists() || snapshot.data().status !== status) throw new Error('changed');
        transaction.update(shipmentRef, { status: next, updated_at: occurredAt });
      });
      await addDoc(collection(db, 'shipments', tracking, 'events'), {
        status: next,
        occurred_at: occurredAt,
        location: location.trim() || null,
        note: note.trim() || null,
        recorded_by: user.uid,
      });
      setLocation(''); setNote('');
    } catch { setError('This shipment changed. Refresh the page before trying again.'); }
    finally { setPending(false); }
  }

  return (
    <form onSubmit={submit} className="entry-form" noValidate>
      <InputField name="location" label="Location (optional)" maxLength={120} value={location} onChange={event => setLocation(event.target.value)} />
      <TextField name="note" label="Customer-visible note (optional)" rows={3} maxLength={500} value={note} onChange={event => setNote(event.target.value)} />
      <FormFeedback error={error} />
      <button className="primary-button" type="submit" disabled={pending}>{pending ? 'Saving update…' : `Mark as ${next}`}</button>
    </form>
  );
}
