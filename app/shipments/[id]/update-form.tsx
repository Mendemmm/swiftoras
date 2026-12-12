'use client';

import { useState, type FormEvent } from 'react';
import { FormFeedback, InputField, TextField } from '../../ui/forms';
import { nextStatus, type ShipmentStatus } from '../data';
import { advanceShipmentStatus } from '../status-update';

export function UpdateForm({ tracking, status, next }: { tracking: string; status: ShipmentStatus; next: ShipmentStatus }) {
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (location.length > 120 || note.length > 500) { setError('Use 120 characters for the location and 500 for the note.'); return; }
    if (nextStatus(status) !== next) { setError('This shipment is no longer available for an update.'); return; }
    setPending(true);
    try {
      await advanceShipmentStatus({ tracking, status, location, note });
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
