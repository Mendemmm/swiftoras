import type { ReactNode } from 'react';

export function LoadingDots({ label = 'Loading' }: { label?: string }) {
  return (
    <span className="loading-dots" role="status" aria-label={label}>
      <span aria-hidden="true" />
      <span aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function PageLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <section className="site-page-loader" aria-label={label}>
      <LoadingDots label={label} />
    </section>
  );
}

export function InlineLoader({ label = 'Loading', children }: { label?: string; children?: ReactNode }) {
  return <span className="inline-loader"><LoadingDots label={label} />{children}</span>;
}
