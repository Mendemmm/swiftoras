import type { Viewport } from 'next';
import type { ReactNode } from 'react';
import { WorkspaceShell } from '../ui/workspace-shell';
import { ShipmentMapShell } from './shipment-map-shell';

export const viewport: Viewport = { themeColor: '#161616', viewportFit: 'cover' };

export default function ShipmentsLayout({ children }: { children: ReactNode }) {
  return <WorkspaceShell><ShipmentMapShell>{children}</ShipmentMapShell></WorkspaceShell>;
}
