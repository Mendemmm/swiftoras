export const statuses = ['Packed', 'Shipped', 'In Transit', 'Delivered'] as const;
export type ShipmentStatus = (typeof statuses)[number];

export type ShipmentSummary = {
  id: string;
  tracking_number: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  estimated_delivery: string;
  created_at: string;
  description?: string;
  latest_update?: {
    status: ShipmentStatus;
    occurred_at: string;
    location: string | null;
    note: string | null;
    latitude?: number | null;
    longitude?: number | null;
  };
};

export type Shipment = ShipmentSummary & { description: string };

export type TrackingEvent = {
  id: string;
  status: ShipmentStatus;
  occurred_at: string;
  location: string | null;
  note: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

export type TrackingPoint = {
  latitude: number;
  longitude: number;
  recorded_at: string;
  status: ShipmentStatus;
};

const dateFormatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
const timeFormatter = new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone: 'UTC' });

export const formatDate = (value: string) => dateFormatter.format(new Date(value));
export const formatTime = (value: string) => `${timeFormatter.format(new Date(value))} UTC`;
export const shipmentUrl = (trackingNumber: string) => `/shipments/${trackingNumber}`;
export function dashboardUrl(query: string, page = 1) {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (page > 1) params.set('page', String(page));
  return params.size ? `/shipments?${params}` : '/shipments';
}
export const isTrackingNumber = (value: string) => /^OGX-\d{8,19}$/.test(value);
export const nextStatus = (current: ShipmentStatus): ShipmentStatus | undefined => {
  const index = statuses.indexOf(current);
  return index >= 0 ? statuses[index + 1] : undefined;
};
