'use client';

import { useMemo, useState } from 'react';

const rates: Record<string, number> = {
  Air: 850,
  Ocean: 380,
  Land: 520,
};

export function PublicRateCalculator() {
  const [mode, setMode] = useState('Land');
  const [weight, setWeight] = useState('');
  const [distance, setDistance] = useState('');
  const estimate = useMemo(() => {
    const kg = Number(weight);
    const km = Number(distance);
    if (!kg || kg < 0 || !km || km < 0) return 0;
    return Math.round(kg * (rates[mode] ?? rates.Land) + km * 25);
  }, [distance, mode, weight]);

  return (
    <section className="public-rate-calculator" aria-labelledby="public-rate-title">
      <div className="public-rate-heading">
        <div>
          <p>Plan your delivery</p>
          <h2 id="public-rate-title">Shipping price calculator</h2>
        </div>
        <span aria-hidden="true">₦</span>
      </div>
      <div className="public-rate-fields">
        <label>Transport mode<select value={mode} onChange={event => setMode(event.target.value)}><option>Land</option><option>Air</option><option>Ocean</option></select></label>
        <label>Weight (kg)<input type="number" min="0" step="0.1" inputMode="decimal" value={weight} onChange={event => setWeight(event.target.value)} placeholder="e.g. 12" /></label>
        <label>Distance (km)<input type="number" min="0" step="1" inputMode="numeric" value={distance} onChange={event => setDistance(event.target.value)} placeholder="e.g. 35" /></label>
      </div>
      <div className="public-rate-result"><span>Estimated delivery cost</span><strong>{estimate ? `₦${estimate.toLocaleString('en-NG')}` : 'Enter weight and distance'}</strong></div>
      <small>Planning estimate only. Final pricing is confirmed after package review.</small>
    </section>
  );
}
