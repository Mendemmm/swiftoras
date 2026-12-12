import type { ReactNode } from 'react';
import { ShipmentMapShell } from '../../shipments/shipment-map-shell';

export default function PublicTrackingLayout({ children }: { children: ReactNode }) {
  return <ShipmentMapShell>{children}</ShipmentMapShell>;
}
