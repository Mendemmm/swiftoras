'use client';

import { type FormEvent } from 'react';
import { isTrackingNumber } from '../shipments/data';
import { useToast } from './site-feedback';
import { Icon } from './icons';

export function TrackingForm({ defaultValue = '' }: { defaultValue?: string }) {
  const { showToast } = useToast();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    const input = event.currentTarget.elements.namedItem('number');
    const value = input instanceof HTMLInputElement ? input.value.trim().toUpperCase() : '';
    if (!isTrackingNumber(value)) {
      event.preventDefault();
      showToast('That tracking number is not valid. Use a format such as SFT-2026-000001.', 'error');
    }
  };

  return (
    <form action="/track" className="public-tracking-form" onSubmit={submit}>
      <label htmlFor="public-tracking-number">Tracking number</label>
      <div className="tracking-form-controls">
        <input id="public-tracking-number" name="number" type="text" placeholder="e.g. SFT-2026-000001" defaultValue={defaultValue} required maxLength={23} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        <button className="primary-button" type="submit"><Icon name="search" />Track Shipment</button>
      </div>
    </form>
  );
}
