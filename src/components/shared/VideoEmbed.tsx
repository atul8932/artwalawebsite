'use client';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { track } from '@/lib/analytics/client';

/** youtube.com/watch?v=, youtu.be/, /shorts/ → privacy-enhanced embed URL; otherwise null. */
export function youtubeEmbed(url: string): string | null {
  try {
    const u = new URL(url);
    let id: string | null = null;
    if (u.hostname === 'youtu.be') id = u.pathname.slice(1);
    else if (u.hostname.endsWith('youtube.com'))
      id = u.searchParams.get('v') ?? u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{6,20})/)?.[1] ?? null;
    return id && /^[\w-]{6,20}$/.test(id)
      ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`
      : null;
  } catch {
    return null;
  }
}

/**
 * Click-to-load video inside the original placeholder box. Before the click only a poster image (or the
 * original placeholder copy) is rendered — no third-party player JavaScript or video bytes are loaded.
 */
export function VideoEmbed({
  url,
  poster,
  title,
  className,
  style,
  fallback,
  event = 'video_play',
}: {
  url: string;
  poster: string | null;
  title: string;
  className: string;
  style?: CSSProperties;
  fallback: ReactNode;
  event?: string;
}) {
  const [playing, setPlaying] = useState(false);
  const yt = youtubeEmbed(url);
  if (playing) {
    return (
      // The box is a brand-new element after the click, so the scroll-reveal observer never marks it `.on`
      // and `.anim .rv:not(.on)` would leave it faded (opacity .25). It is already on screen: mark it shown.
      <div className={className + ' vplayer on'} style={style}>
        {yt ? (
          <iframe
            src={yt}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            loading="lazy"
          />
        ) : (
          <video
            src={url}
            poster={poster ?? undefined}
            controls
            autoPlay
            playsInline
            preload="metadata"
            aria-label={title}
          />
        )}
      </div>
    );
  }
  return (
    <button
      type="button"
      className={className + ' vplayer'}
      style={style}
      aria-label={`Play video: ${title}`}
      onClick={() => {
        setPlaying(true);
        track(event, { title });
      }}
    >
      {poster ? (
        // eslint-disable-next-line @next/next/no-img-element -- poster from the admin-managed CDN; dimensions fixed by the box
        <img src={poster} alt="" loading="lazy" decoding="async" />
      ) : null}
      <div className="vp-overlay">{poster ? <div className="play">▶</div> : fallback}</div>
    </button>
  );
}
