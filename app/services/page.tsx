import Link from 'next/link';
import { quoteUrl } from '../quotes/data';
import { Brand } from '../ui/brand';
import { Icon } from '../ui/icons';
import { serviceCards } from './data';

export default function ServicesPage() {
  return (
    <section className="service-directory site-width" aria-labelledby="service-directory-title">
      <header className="public-header"><Brand /><Link className="outline-link" href="/#services">Back to homepage</Link></header>
      <h1 id="service-directory-title" className="main-heading">Freight and logistics services</h1>
      <div className="service-grid">
        {serviceCards.map(({ slug, title, overview }) => (
          <article key={slug} className="service-card">
            <div className={`freight-service-art freight-service-${slug}`} aria-hidden="true" />
            <div className="service-body">
              <h2>{title}</h2>
              <p>{overview}</p>
              <Link className="directory-quote-link" href={quoteUrl(slug)} aria-label={`Request a quote for ${title.toLowerCase()}`}>Request a quote <Icon name="arrow" /></Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
