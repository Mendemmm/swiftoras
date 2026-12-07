'use client';

import { useRouter } from 'next/navigation';
import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Icon, type IconName } from './icons';

export function StartSlider({ href, icon = 'parcel' }: { href: '/shipments' | '/auth/sign-in'; icon?: IconName }) {
  const router = useRouter();
  const instructionsId = useId();
  const rail = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; start: number; distance: number; progress: number } | null>(null);
  const finished = useRef(false);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);

  function open() {
    if (finished.current) return;
    finished.current = true;
    setProgress(100);
    router.push(href);
  }

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || finished.current || !rail.current) return;
    const distance = rail.current.clientWidth - event.currentTarget.offsetWidth - 14;
    if (distance <= 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, start: event.clientX, distance, progress };
    setDragging(true);
  }

  function getProgress(current: NonNullable<typeof drag.current>, clientX: number) {
    return Math.min(100, Math.max(0, current.progress + (clientX - current.start) / current.distance * 100));
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (current?.id === event.pointerId) setProgress(getProgress(current, event.clientX));
  }

  function end(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const current = drag.current;
    if (current?.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (!cancelled && getProgress(current, event.clientX) >= 88) open();
    else setProgress(0);
  }

  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, number> = { ArrowRight: 20, ArrowUp: 20, ArrowLeft: -20, ArrowDown: -20 };
    if (event.key !== 'Home' && event.key !== 'End' && !(event.key in steps)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? 100 : progress + steps[event.key];
    if (next >= 100) open();
    else setProgress(Math.max(0, next));
  }

  return (
    <div className="action-bar start-slider" ref={rail} data-dragging={dragging || undefined}>
      <span className="start-slider-label" aria-hidden="true">Slide to get started</span>
      <span className="chevrons" aria-hidden="true"><Icon name="chevron" /><Icon name="chevron" /><Icon name="chevron" /></span>
      <div
        className={`action-icon start-slider-thumb start-slider-thumb-${icon}`}
        role="slider"
        tabIndex={0}
        aria-label="Slide to get started"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
        aria-describedby={instructionsId}
        style={{ left: `calc(${progress}% + ${7 - progress * .67}px)` }}
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={event => end(event, true)}
        onLostPointerCapture={event => end(event, true)}
        onKeyDown={keyDown}
      >
        <Icon name={icon} />
      </div>
      <span className="sr-only" id={instructionsId}>Drag to the right, use the arrow keys to reach the end, or press End.</span>
    </div>
  );
}
