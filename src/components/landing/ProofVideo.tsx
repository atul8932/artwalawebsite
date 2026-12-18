'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { youtubeEmbed } from '@/components/shared/VideoEmbed';
import { track } from '@/lib/analytics/client';

/** instagram.com/reel/<id>/ (or /p/<id>/) → Instagram's own embed URL; otherwise null. */
export function instagramEmbed(url: string): string | null {
  try {
    const u = new URL(url);
    if (!/(^|\.)instagram\.com$/.test(u.hostname)) return null;
    const m = u.pathname.match(/\/(reel|reels|p|tv)\/([\w-]{5,20})/);
    return m ? `https://www.instagram.com/${m[1] === 'reels' ? 'reel' : m[1]}/${m[2]}/embed/` : null;
  } catch {
    return null;
  }
}

/**
 * A proof line ("20M+ views on our Nose drawing reel") that opens the real video in a popup.
 * The player is only loaded after the click, so the page itself stays light.
 */
export function ProofVideo({
  url,
  title,
  children,
}: {
  url: string | null;
  title: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const yt = url ? youtubeEmbed(url) : null;
  const ig = url && !yt ? instagramEmbed(url) : null;
  const embed = yt ?? ig;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!url) return <span>{children}</span>;
  return (
    <>
      <button
        type="button"
        className="proof-btn"
        onClick={() => {
          setOpen(true);
          track('proof_video_open', { title });
        }}
      >
        {children}
        <span className="proof-watch">▶ Video dekho</span>
      </button>
      {open && (
        <div
          className="modal"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <div className={'sheet vsheet' + (ig ? ' portrait' : '')}>
            <button type="button" className="x" aria-label="Close" onClick={() => setOpen(false)}>
              ×
            </button>
            <h3>{title}</h3>
            {embed ? (
              <div className="vframe">
                <iframe
                  src={embed}
                  title={title}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              </div>
            ) : null}
            <a className="note-sm" href={url} target="_blank" rel="noopener noreferrer">
              {ig ? 'Instagram pe kholo ↗' : 'Naye tab mein kholo ↗'}
            </a>
          </div>
        </div>
      )}
    </>
  );
}
