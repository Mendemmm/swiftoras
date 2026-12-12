export const statuses = ['Packed', 'Shipped', 'In Transit', 'Delivered'] as const;
export type ShipmentStatus = (typeof statuses)[number];
export type ShipmentCoordinates = { latitude: number; longitude: number };
export type FreightType = 'Air Freight' | 'Ocean Freight' | 'Land Freight' | 'Choose for Me';
export type ShipmentContact = {
  first_name?: string;
  last_name?: string;
  phone?: string;
  email?: string;
  address?: string;
};

export type ShipmentSummary = {
  id: string;
  tracking_number: string;
  origin: string;
  destination: string;
  status: ShipmentStatus;
  estimated_delivery: string;
  created_at: string;
  freight_type?: FreightType | string | null;
  sender?: ShipmentContact | null;
  recipient?: ShipmentContact | null;
  origin_coordinates?: ShipmentCoordinates | null;
  destination_coordinates?: ShipmentCoordinates | null;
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
export const isSwiftoraTrackingNumber = (value: string) => /^SFT-\d{4}-\d{6}$/.test(value);
export const isLegacyTrackingNumber = (value: string) => /^OGX-\d{8,19}$/.test(value);
// Keep legacy waybills readable while all newly issued Swiftora waybills use
// the current SFT-year-sequence format.
export const isTrackingNumber = (value: string) => isSwiftoraTrackingNumber(value) || isLegacyTrackingNumber(value);
export function randomSwiftoraTrackingNumber(year = new Date().getUTCFullYear()) {
  return `SFT-${year}-${String(Math.floor(100000 + Math.random() * 900000))}`;
}
/**
 * Public tracking needs a route label, not a customer's full street address.
 * Prefer the last comma-delimited place without a number (city/region), and
 * fall back to a generic label when an address does not contain a safe place.
 */
export function publicPlaceLabel(value: string, fallback: string) {
  const parts = value.split(',').map(part => part.trim()).filter(Boolean);
  const place = [...parts].reverse().find(part => /[a-z]/i.test(part) && !/\d/.test(part));
  if (place) return place.slice(0, 200);
  return parts.length > 1 ? parts.at(-1)!.replace(/\d+/g, '').trim().slice(0, 200) || fallback : fallback;
}
export function publicPackageDescription(value: string) {
  const cleaned = value.replace(/\s*\(\s*\$[\d,.]+\s*\)/g, '').trim();
  return cleaned.slice(0, 500) || 'Shipment';
}
export const nextStatus = (current: ShipmentStatus): ShipmentStatus | undefined => {
  const index = statuses.indexOf(current);
  return index >= 0 ? statuses[index + 1] : undefined;
};
