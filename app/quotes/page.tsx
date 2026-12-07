import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireProfile, session } from '../lib/session';
import { formatDate } from '../shipments/data';
import { Brand } from '../ui/brand';
import { FormFeedback } from '../ui/forms';
import { freightServices, isFreightService, type FreightService } from './data';
import { QuoteForm } from './form';

type Quote = { id: string; requester_id: string; request_key: string; service: FreightService; origin: string; destination: string; details: string; created_at: string };

export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ service?: string; submitted?: string }> }) {
  const { service, submitted } = await searchParams;
  const initialService = isFreightService(service) ? service : undefined;
  if (!await session()) redirect(`/auth/sign-in?quote=${initialService ?? 'request'}`);
  const { client, profile } = await requireProfile();
  const { data, error } = await client.from('quote_requests').select('id,requester_id,request_key,service,origin,destination,details,created_at')
    .order('created_at', { ascending: false }).limit(20).returns<Quote[]>();
  const staff = profile.role === 'staff';
  const { data: contacts } = staff && data?.length
    ? await client.rpc('ogex_quote_request_contacts', { p_ids: data.map(request => request.id) })
    : { data: [] };
  const emailByQuote = new Map<string, string>((contacts ?? []).map(({ quote_id, email }: { quote_id: string; email: string }) => [quote_id, email]));

  return (
    <section className="quote-page site-width" aria-labelledby="quote-page-title">
      <header className="public-header"><Brand /><Link href="/shipments" className="outline-link">Shipments</Link></header>
      <div className="quote-page-grid">
        <div className="tracking-card">
          <h1 id="quote-page-title" className="main-heading">Request a quote</h1>
          <QuoteForm key={`${initialService ?? ''}:${submitted ?? ''}`} requestKey={randomUUID()} initialService={initialService} />
        </div>
        <section className="tracking-card" id="requests" aria-labelledby="quote-requests-title">
          <h2 id="quote-requests-title">{staff ? 'Recent quote requests' : 'Your quote requests'}</h2>
          {submitted && data?.some(request => request.request_key === submitted && request.requester_id === profile.id) && <FormFeedback message="Your quote request was submitted." />}
          {error ? <FormFeedback error="Quote requests could not be loaded." /> : data.length ? (
            <ul className="quote-requests">
              {data.map(request => {
                const email = emailByQuote.get(request.id);
                return <li key={request.id}><h3>{freightServices[request.service]}</h3><p>{request.origin} → {request.destination}</p><p>{request.details}</p><time dateTime={request.created_at}>{formatDate(request.created_at)}</time>{email && <a href={`mailto:${encodeURIComponent(email)}`}>Email requester</a>}</li>;
              })}
            </ul>
          ) : <p>No quote requests yet.</p>}
        </section>
      </div>
    </section>
  );
}
