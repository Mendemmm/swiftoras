'use client';

import { useEffect, useState, type ReactNode } from 'react';

export function StickyHeader({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return <header className="sticky-header" data-scrolled={scrolled}><div className="public-header site-width">{children}</div></header>;
}
