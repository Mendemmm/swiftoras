'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import oceanPoster from '../../assets/swiftora-ocean-hero.webp';
import roadPoster from '../../assets/swiftora-road-hero.webp';

const slides = [
  { id: 'hero-sea', label: 'Ocean freight', src: '/hero-video-1.mp4' },
  { id: 'hero-logistics', label: 'Logistics', src: '/hero-video-2.mp4' },
];
const slideDuration = 8000;

function playVideo(video: HTMLVideoElement | null) {
  if (!video) return;
  video.muted = true;
  // Some browsers require a tap even for muted autoplay.
  void video.play().catch(() => {});
}

export function HeroCarousel({ sea, logistics }: { sea: ReactNode; logistics: ReactNode }) {
  const [slide, setSlide] = useState(0);
  const [contentFocused, setContentFocused] = useState(false);
  const [roadVideoReady, setRoadVideoReady] = useState(false);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const logisticsPanel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const video = videos.current[slide];
    if (video) {
      video.currentTime = 0;
      playVideo(video);
    }

    const outgoing = videos.current.filter((item, index) => item && index !== slide);
    const pauseOutgoing = () => outgoing.forEach(item => item?.pause());
    const panel = logisticsPanel.current;
    const fadeDuration = panel ? parseFloat(getComputedStyle(panel).transitionDuration) * 1000 : 0;
    if (fadeDuration === 0) {
      pauseOutgoing();
      return;
    }
    const timer = window.setTimeout(pauseOutgoing, fadeDuration);
    return () => window.clearTimeout(timer);
  }, [slide]);

  useEffect(() => {
    if (contentFocused) return;
    const advance = () => setSlide(current => current === slide ? (current + 1) % slides.length : current);
    const video = videos.current[slide];
    let timer = window.setTimeout(advance, slideDuration);
    const allowBuffering = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(advance, slideDuration + 3000);
    };
    const checkPlayback = () => {
      if (video && video.currentTime * 1000 >= slideDuration) advance();
    };
    if (video && !video.paused && video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) allowBuffering();
    video?.addEventListener('playing', allowBuffering, { once: true });
    video?.addEventListener('timeupdate', checkPlayback);
    return () => {
      window.clearTimeout(timer);
      video?.removeEventListener('playing', allowBuffering);
      video?.removeEventListener('timeupdate', checkPlayback);
    };
  }, [contentFocused, slide]);

  return (
    <section
      className="hero-carousel"
      aria-label="Swiftora services"
      aria-roledescription="carousel"
    >
      <div
        className="hero-stage"
        onFocus={() => setContentFocused(true)}
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setContentFocused(false); }}
      >
        {slides.map(({ id, src }, index) => {
          const isSea = index === 0;
          const video = (
            <video
              ref={element => { videos.current[index] = element; }}
              className={isSea ? 'sea-hero-video' : 'logistics-hero-video'}
              aria-hidden="true"
              src={src}
              poster={isSea ? oceanPoster.src : roadPoster.src}
              // Keep the inactive slide out of the network until it is
              // selected. The source videos are several megabytes each.
              preload={slide === index ? 'metadata' : 'none'}
              autoPlay={slide === index}
              muted
              playsInline
              loop
              onPlaying={isSea ? undefined : () => setRoadVideoReady(true)}
            />
          );
          return (
            <div key={id} ref={isSea ? undefined : logisticsPanel} className="hero-panel" id={id} data-active={slide === index} inert={slide !== index} aria-hidden={slide !== index}>
              {isSea ? (
                <div className="sea-hero">{video}{sea}</div>
              ) : (
                <div className="logistics-hero">
                  <div className="logistics-hero-art" aria-hidden="true" data-video-ready={roadVideoReady}>
                    <span className="vehicle-logo logistics-truck-logo" />
                    <span className="vehicle-logo logistics-van-logo" />
                    <span className="vehicle-logo logistics-bike-logo" />
                    {video}
                  </div>
                  {logistics}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="hero-slide-controls site-width" role="group" aria-label="Choose a slide">
        {slides.map(({ id, label }, index) => (
          <button key={id} type="button" aria-controls={id} aria-pressed={slide === index} onClick={() => {
            playVideo(videos.current[index] ?? null);
            setSlide(index);
          }}>
            <span aria-hidden="true" />{label}
          </button>
        ))}
      </div>
    </section>
  );
}
