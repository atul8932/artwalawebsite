import type { ReactNode } from 'react';

/** Real artwork image inside the original .ph box (same geometry), or the original placeholder copy. */
export function ArtworkBox({
  src,
  alt,
  children,
  className = 'ph',
}: {
  src?: string | null;
  alt: string;
  children: ReactNode;
  className?: string;
}) {
  if (!src) return <div className={className}>{children}</div>;
  return (
    <div className={className + ' has-img'}>
      {/* eslint-disable-next-line @next/next/no-img-element -- CDN-transformed URL (see lib/media/image-url); box fixes the size */}
      <img src={src} alt={alt} loading="lazy" decoding="async" />
    </div>
  );
}
