'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { formText, isDate, isEmail } from '../lib/form';
import { requireStaff } from '../lib/session';
import { isTrackingNumber, nextStatus, shipmentUrl, type ShipmentStatus } from './data';

export type ShipmentFormState = {
  fields?: Partial<Record<'email' | 'origin' | 'destination' | 'description' | 'estimate' | 'location' | 'note', string>>;
  error?: string;
  email?: string;
};

export type CustomerLookup = { email?: string; found?: boolean; error?: string };

export async function findCustomer(_: CustomerLookup, form: FormData): Promise<CustomerLookup> {
  const { client } = await requireStaff();
  const email = formText(form, 'email').toLowerCase();
  if (!isEmail(email)) return { email, error: 'Enter a valid customer email address.' };
  const { data, error } = await client.rpc('ogex_find_customer', { p_email: email });
  if (error) return { email, error: 'Customer lookup failed. Try again.' };
  return data ? { email, found: true } : { email, error: 'No confirmed customer has that email address.' };
}

export async function createShipment(requestId: string, _: ShipmentFormState, form: FormData): Promise<ShipmentFormState> {
  const { client } = await requireStaff();
  const email = formText(form, 'email').toLowerCase();
  const origin = formText(form, 'origin');
  const destination = formText(form, 'destination');
  const description = formText(form, 'description');
  const estimate = formText(form, 'estimate');
  const fields: NonNullable<ShipmentFormState['fields']> = {};
  if (!isEmail(email)) fields.email = 'Enter a valid customer email address.';
  if (!origin || origin.length > 200) fields.origin = 'Enter an origin between 1 and 200 characters.';
  if (!destination || destination.length > 200) fields.destination = 'Enter a destination between 1 and 200 characters.';
  if (!description || description.length > 500) fields.description = 'Enter a description between 1 and 500 characters.';
  if (!isDate(estimate)) fields.estimate = 'Enter a valid estimated delivery date.';
  if (Object.keys(fields).length) return { fields, email };

  const { data, error } = await client.rpc('ogex_create_shipment', {
    p_request_id: requestId,
    p_customer_email: email,
    p_origin: origin,
    p_destination: destination,
    p_description: description,
    p_estimated_delivery: estimate,
  });

  if (error?.code === 'OG001') return { email, fields: { email: 'No confirmed customer has that email address.' } };
  if (error || typeof data !== 'string' || !isTrackingNumber(data)) {
    return { error: 'The shipment couldn’t be saved. Try submitting this form again.' };
  }
  revalidatePath('/shipments');
  redirect(shipmentUrl(data));
}

export async function advanceShipment(
  tracking: string, expected: ShipmentStatus, _: ShipmentFormState, form: FormData,
): Promise<ShipmentFormState> {
  const { client } = await requireStaff();
  if (!isTrackingNumber(tracking) || !nextStatus(expected)) return { error: 'No further update is available for this shipment.' };
  const location = formText(form, 'location');
  const note = formText(form, 'note');
  const fields: NonNullable<ShipmentFormState['fields']> = {};
  if (location.length > 120) fields.location = 'Use 120 characters or fewer.';
  if (note.length > 500) fields.note = 'Use 500 characters or fewer.';
  if (Object.keys(fields).length) return { fields };

  const { error } = await client.rpc('ogex_advance_shipment', {
    p_tracking_number: tracking, p_expected_status: expected, p_location: location || null, p_note: note || null,
  });
  if (error?.code === 'OG002') return { error: 'This shipment changed. Reload the page before trying again.' };
  if (error?.code === 'OG003') return { error: 'This shipment is no longer available.' };
  if (error) return { error: 'The update couldn’t be saved. Try again.' };
  revalidatePath('/shipments');
  revalidatePath(shipmentUrl(tracking));
  redirect(shipmentUrl(tracking));
}
