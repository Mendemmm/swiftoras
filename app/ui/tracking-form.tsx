import { Icon } from './icons';

export function TrackingForm({ defaultValue = '' }: { defaultValue?: string }) {
  return (
    <form action="/track" className="public-tracking-form">
      <label htmlFor="public-tracking-number">Tracking number</label>
      <div className="tracking-form-controls">
        <input id="public-tracking-number" name="number" type="text" placeholder="e.g. SFT-2026-000001" defaultValue={defaultValue} required maxLength={23} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
        <button className="primary-button" type="submit"><Icon name="search" />Track Shipment</button>
      </div>
    </form>
  );
}
