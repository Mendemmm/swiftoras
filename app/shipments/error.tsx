'use client';

export default function ShipmentError({ reset }: { reset: () => void }) {
  return (
    <section className="dashboard gutter min-h-svh">
      <h1 className="main-heading">Shipments unavailable</h1>
      <p className="dashboard-state" role="alert">The request failed. Try loading the page again.</p>
      <button className="primary-button mt-5" type="button" onClick={reset}>Try again</button>
    </section>
  );
}
