import type { Viewport } from 'next';
import type { ReactNode } from 'react';
import { ShipmentMapShell } from '../../shipments/shipment-map-shell';

export const viewport: Viewport = { themeColor: '#ffffff', viewportFit: 'cover' };

export default function PublicTrackingLayout({ children }: { children: ReactNode }) {
  return <ShipmentMapShell>{children}</ShipmentMapShell>;
}
