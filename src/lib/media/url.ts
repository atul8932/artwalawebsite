import { z } from 'zod';

/**
 * A media reference stored in content: an https:// URL (Cloudinary, YouTube, any CDN) or a file uploaded
 * to this site's own storage (/media/…). Plain http, javascript:, data: etc. are rejected.
 */
export const LOCAL_MEDIA_RE = /^\/media\/[A-Za-z0-9/_.-]{1,200}$/;
export const mediaUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((v) => (LOCAL_MEDIA_RE.test(v) && !v.includes('..')) || /^https:\/\/[^\s"'<>]+$/.test(v), {
    message: 'Must be an https:// link or an uploaded file (/media/…)',
  });

export function isYouTube(url: string) {
  return /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(url);
}
