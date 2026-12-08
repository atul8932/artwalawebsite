'use client';
import { youtubeThumb } from './upload';
import type { MediaKind } from './types';

/** Small preview of an image, an uploaded video, or a YouTube link. */
export function MediaPreview({
  url,
  kind,
  alt = '',
  aspect = '16/9',
}: {
  url: string | null;
  kind: MediaKind;
  alt?: string;
  aspect?: string;
}) {
  const style = { aspectRatio: aspect } as const;
  if (!url)
    return (
      <div className="mp-empty" style={style}>
        {kind === 'VIDEO' ? '🎬' : '🖼️'} Abhi koi {kind === 'VIDEO' ? 'video' : 'image'} nahi — website pe
        placeholder box dikh raha hai
      </div>
    );
  if (kind === 'IMAGE')
    // eslint-disable-next-line @next/next/no-img-element -- admin preview of arbitrary uploaded media
    return <img className="mp-thumb" style={style} src={url} alt={alt} loading="lazy" />;
  const yt = youtubeThumb(url);
  if (yt)
    return (
      <div className="mp-thumb mp-yt" style={style}>
        {/* eslint-disable-next-line @next/next/no-img-element -- YouTube thumbnail */}
        <img src={yt} alt="" loading="lazy" />
        <span>▶ YouTube</span>
      </div>
    );
  return <video className="mp-thumb" style={style} src={url} preload="metadata" controls muted playsInline />;
}
