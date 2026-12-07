'use client';

import { useActionState, useState } from 'react';
import { FormFeedback, InputField, TextField } from '../ui/forms';
import { saveQuote, type QuoteState } from './actions';
import { freightServices, type FreightService } from './data';

export function QuoteForm({ requestKey, initialService }: { requestKey: string; initialService?: FreightService }) {
  const [stableRequestKey] = useState(requestKey);
  const [state, action, pending] = useActionState<QuoteState, FormData>(saveQuote.bind(null, stableRequestKey), {});
  const [service, setService] = useState<string>(initialService ?? '');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [details, setDetails] = useState('');
  return (
    <form className="entry-form" action={action}>
      <div className="input-field">
        <label htmlFor="service">Freight service</label>
        <select id="service" name="service" required value={service} onChange={event => setService(event.target.value)}>
          <option value="" disabled>Choose a service</option>
          {Object.entries(freightServices).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
        </select>
      </div>
      <InputField name="origin" label="Origin" required maxLength={120} value={origin} onChange={event => setOrigin(event.target.value)} />
      <InputField name="destination" label="Destination" required maxLength={120} value={destination} onChange={event => setDestination(event.target.value)} />
      <TextField name="details" label="Cargo details" required maxLength={1000} rows={4} value={details} onChange={event => setDetails(event.target.value)} placeholder="Describe the cargo, dimensions, and preferred delivery date." />
      <FormFeedback error={state.error} />
      <button type="submit" className="primary-button" disabled={pending}>{pending ? 'Submitting…' : 'Submit quote request'}</button>
    </form>
  );
}
