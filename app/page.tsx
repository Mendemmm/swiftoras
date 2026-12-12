import Link from 'next/link';
import { StartSlider } from './ui/start-slider';
import { TrackingForm } from './ui/tracking-form';
import { Icon } from './ui/icons';
import { Brand } from './ui/brand';
import { HeroCarousel } from './ui/hero-carousel';
import { StickyHeader } from './ui/sticky-header';
import { session } from './lib/session';
import { brandName } from './lib/brand';
import { serviceCards } from './services/data';

const benefits = [
  { icon: 'truck', title: 'Pickup and last-mile delivery', text: 'Arrange collection, regional transport, or delivery to your customer.' },
  { icon: 'parcel', title: 'Storage between deliveries', text: 'Coordinate inventory storage around incoming stock and outgoing orders.' },
  { icon: 'route', title: 'Delivery updates you can follow', text: 'See the status and recorded milestones for each delivery.' },
  { icon: 'account', title: 'One place for shipment records', text: 'Find tracking details, estimated dates, and delivery history in your account.' },
] as const;

export default async function HomePage() {
  const active = await session();
  const destination = active ? '/shipments' : '/auth/sign-in';
  const quoteHref = (service?: string) => active
    ? `/quotes${service ? `?service=${service}` : ''}`
    : `/auth/sign-in?quote=${service ?? 'request'}`;

  return (
    <div className="public-home">
      <StickyHeader>
        <Brand />
        <nav aria-label="Main navigation" className="public-section-nav">
          <Link href="#services">Services</Link><Link href="#about">About</Link><Link href="#track">Tracking</Link>
          <Link href="#pricing">Pricing</Link><Link href="#contact">Contact</Link>
        </nav>
        <div className="public-header-actions">
          <Link href={destination} className="public-sign-in public-account-avatar" aria-label={active ? 'Open dashboard' : 'Sign in'} title={active ? 'Dashboard' : 'Sign in'}><Icon name="account" /></Link>
          <Link href="#track" className="primary-button">Track delivery</Link>
        </div>
      </StickyHeader>

      <HeroCarousel sea={
        <section className="site-width sea-hero-content" aria-labelledby="sea-title">
          <div className="logistics-hero-copy">
            <p className="section-label">{brandName} logistics</p>
            <h1 id="sea-title">Smart shipping.<span>Made simple.</span></h1>
            <p>Plan your freight by air, sea or road. Follow every shipment from dispatch to delivery.</p>
            <div className="logistics-hero-actions">
              <Link className="primary-button" href={quoteHref('ocean')}>Request a quote <Icon name="chevron" /></Link>
              <Link className="outline-link" href="#services">Explore services</Link>
            </div>
            <StartSlider href={destination} icon="plane" />
          </div>
          <dl className="logistics-facts">
            <div><Icon name="truck" /><dt>3 transport modes</dt><dd>Air, ocean and road</dd></div>
            <div><Icon name="route" /><dt>4 tracking stages</dt><dd>Packed through Delivered</dd></div>
            <div><Icon name="parcel" /><dt>1 shipment history</dt><dd>Every recorded update</dd></div>
          </dl>
        </section>
      } logistics={
        <section className="site-width logistics-hero-content" aria-labelledby="welcome-title">
          <div className="logistics-hero-copy">
            <p className="section-label">{brandName} logistics</p>
            <h1 id="welcome-title">Logistics that <span>keep you moving.</span></h1>
            <p>From parcel pickup and last-mile delivery to warehousing and freight, manage the movement of your goods in one place.</p>
            <div className="logistics-hero-actions">
              <Link className="primary-button" href={quoteHref()}>Request a quote <Icon name="chevron" /></Link>
              <Link className="outline-link" href="#track">Track a delivery</Link>
            </div>
            <StartSlider href={destination} icon="plane" />
          </div>
          <dl className="logistics-facts">
            <div><Icon name="truck" /><dt>Pickup &amp; delivery</dt><dd>Local and regional transport</dd></div>
            <div><Icon name="parcel" /><dt>Storage &amp; inventory</dt><dd>Warehousing between moves</dd></div>
            <div><Icon name="route" /><dt>Delivery tracking</dt><dd>Milestones in one place</dd></div>
          </dl>
        </section>
      } />

      <section className="home-services site-width" id="services" aria-labelledby="services-title">
        <div className="section-heading">
          <div><p className="section-label">Our services</p><h2 id="services-title">Logistics services<br className="services-title-break" /> <span>for your business</span></h2></div>
          <Link className="outline-link explore-services" href="/services">Explore All Services <Icon name="arrow" /></Link>
        </div>
        <div className="service-grid">
          {serviceCards.map(({ slug, title, description }) => (
            <article key={slug} className="service-card">
              <div className={`freight-service-art freight-service-${slug}`} aria-hidden="true" />
              <div className="service-body">
                <h3>{title}</h3>
                <p>{description}</p>
                <Link className="service-arrow" href={quoteHref(slug)} aria-label={`Request a quote for ${title.toLowerCase()}`}><Icon name="arrow" /></Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="home-benefits site-width" id="about" aria-labelledby="about-title">
        <div>
          <p className="section-label">Why {brandName}</p>
          <h2 id="about-title">From collection <span>to delivery.</span></h2>
          <p>Coordinate transport, storage, and delivery with a single view of the work.</p>
          <ul className="benefit-list">
            {benefits.map(({ icon, title, text }) => <li key={title}><Icon name={icon} /><div><h3>{title}</h3><p>{text}</p></div></li>)}
          </ul>
        </div>
        <div className="network-globe" aria-hidden="true" />
      </section>

      <section className="home-track site-width" id="track" aria-labelledby="track-title">
        <div><p className="section-label">Delivery tracking</p><h2 id="track-title">Track your delivery</h2><p>Enter a valid tracking number to see the latest status, location, and delivery history.</p></div>
        <TrackingForm />
      </section>

      <section className="home-customers site-width" aria-labelledby="customers-title">
        <div><p className="section-label">Who we help</p><h2 id="customers-title">Supporting <span>everyday operations.</span></h2></div>
        <div className="customer-cases">
          <article><h3>Retail and e-commerce</h3><p>Move stock to stores, arrange parcel collections, and follow orders through to delivery.</p></article>
          <article><h3>Suppliers and distributors</h3><p>Coordinate inbound stock, storage, and onward distribution to your delivery destinations.</p></article>
        </div>
      </section>

      <section className="quote-banner site-width" id="contact" aria-labelledby="pricing">
        <div><p className="section-label">Pricing and enquiries</p><h2 id="pricing">Let’s plan your next move.</h2><p>Tell us what you need to move or store so the {brandName} team can review your request.</p></div>
        <Link className="primary-button" href={quoteHref()}>Request a quote <Icon name="chevron" /></Link>
      </section>

      <footer className="public-footer site-width">
        <Brand />
        <nav aria-label="Footer navigation"><Link href="#services">Services</Link><Link href="#track">Tracking</Link><Link href="#contact">Contact</Link><Link href={destination}>{active ? 'Dashboard' : 'Sign in'}</Link></nav>
      </footer>
    </div>
  );
}
