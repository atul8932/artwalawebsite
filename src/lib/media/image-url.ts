/**
 * Responsive, format-negotiated images via the CDN. For Cloudinary URLs we inject an automatic
 * format (AVIF/WebP), automatic quality and a width transform; other hosts are returned unchanged.
 */
export function cdnImage(url: string, width: number): string {
  const m = url.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/);
  if (!m) return url;
  return `${m[1]}f_auto,q_auto,c_limit,w_${Math.round(width * 2)}/${m[2]}`;
}
