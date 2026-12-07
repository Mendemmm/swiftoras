import Link from 'next/link';

export default function ShipmentNotFound() {
  return (
    <section className="form-screen gutter min-h-svh">
      <h1 className="main-heading">Shipment unavailable</h1>
      <p className="dashboard-state">This shipment could not be found.</p>
      <Link className="primary-button mt-5" href="/shipments">Back to recent shipping</Link>
    </section>
  );
}
