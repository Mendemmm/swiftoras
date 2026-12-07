'use client';

import { useState, useSyncExternalStore } from 'react';

const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

function subscribeToMotionPreference(notify: () => void) {
  const preference = window.matchMedia(reducedMotionQuery);
  preference.addEventListener('change', notify);
  return () => preference.removeEventListener('change', notify);
}

export function TruckScene({ className }: { className: 'welcome-hero' | 'auth-scene' }) {
  const reducedMotion = useSyncExternalStore(
    subscribeToMotionPreference,
    () => window.matchMedia(reducedMotionQuery).matches,
    () => true,
  );
  const [override, setOverride] = useState<'playing' | 'paused'>();
  const motion = override ?? (reducedMotion ? 'still' : 'playing');

  return (
    <div className={`truck-scene ${className}`} data-motion={motion}>
      <div className="truck-frame" aria-hidden="true">
        <div className="truck-body">
          <span className="vehicle-logo sunset-trailer-logo" />
          <span className="vehicle-logo sunset-cab-logo" />
          <span className="truck-wheel truck-wheel-front"><span /></span>
          <span className="truck-wheel truck-wheel-rear"><span /></span>
        </div>
      </div>
      <button
        type="button"
        className="truck-motion-toggle"
        aria-label={motion === 'playing' ? 'Pause truck animation' : 'Play truck animation'}
        onClick={() => setOverride(motion === 'playing' ? 'paused' : 'playing')}
      >
        <span className={motion === 'playing' ? 'motion-pause' : 'motion-play'} aria-hidden="true" />
      </button>
    </div>
  );
}
