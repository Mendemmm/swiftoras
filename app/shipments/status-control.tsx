'use client';

import { useState } from 'react';
import { nextStatus, type ShipmentStatus } from './data';
import { advanceShipmentStatus } from './status-update';

export function ShipmentStatusControl({ tracking, status, onSaved }: {
  tracking: string;
  status: ShipmentStatus;
  onSaved?: (status: ShipmentStatus) => void;
}) {
  const next = nextStatus(status);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  if (!next) return <div className="shipment-status-control shipment-status-complete"><span>Operations</span><strong>Delivery complete</strong></div>;

  async function advance() {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      const saved = await advanceShipmentStatus({ tracking, status });
      onSaved?.(saved);
    } catch (reason) {
      setError(reason instanceof Error && reason.message === 'changed' ? 'This shipment changed. Refresh and try again.' : 'Status update failed. Try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="shipment-status-control">
      <div><span>Operations status</span><strong>{status}</strong></div>
      <button type="button" className="secondary-button" onClick={advance} disabled={pending}>{pending ? 'Updating…' : `Mark as ${next}`}</button>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
