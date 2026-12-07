'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { formText } from '../lib/form';
import { requireProfile } from '../lib/session';
import { isFreightService } from './data';

export type QuoteState = { error?: string };

export async function saveQuote(key: string, _: QuoteState, form: FormData): Promise<QuoteState> {
  const service = formText(form, 'service');
  const origin = formText(form, 'origin');
  const destination = formText(form, 'destination');
  const details = formText(form, 'details');
  if (!isFreightService(service) || !origin || origin.length > 120 || !destination || destination.length > 120 || !details || details.length > 1000) {
    return { error: 'Choose a service and enter the origin, destination, and cargo details.' };
  }

  const { client, profile } = await requireProfile();
  const { error } = await client.from('quote_requests').upsert(
    { requester_id: profile.id, request_key: key, service, origin, destination, details },
    { onConflict: 'requester_id,request_key', ignoreDuplicates: true },
  );
  if (error) return { error: 'The quote request could not be saved. Try again.' };
  revalidatePath('/quotes');
  redirect(`/quotes?submitted=${key}#requests`);
}
