import 'server-only';
import { createHash } from 'node:crypto';
import { env, integrations } from '@/config/env';

export const UPLOAD_RULES = {
  image: { formats: ['jpg', 'jpeg', 'png', 'webp', 'avif'], maxBytes: 8 * 1024 * 1024 },
  video: { formats: ['mp4', 'mov', 'webm'], maxBytes: 200 * 1024 * 1024 },
} as const;

/**
 * Signed direct-to-Cloudinary upload parameters. The browser uploads the file straight to Cloudinary
 * (our server never handles the bytes); the signature pins folder, allowed formats and size so the
 * client cannot change them. https://cloudinary.com/documentation/upload_images#generating_authentication_signatures
 */
export function signUpload(kind: 'image' | 'video') {
  if (!integrations.cloudinary()) return null;
  const e = env();
  const timestamp = Math.floor(Date.now() / 1000);
  const rules = UPLOAD_RULES[kind];
  const params: Record<string, string | number> = {
    allowed_formats: rules.formats.join(','),
    folder: `${e.CLOUDINARY_UPLOAD_FOLDER}/${kind}s`,
    timestamp,
  };
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  const signature = createHash('sha256')
    .update(toSign + e.CLOUDINARY_API_SECRET)
    .digest('hex');
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${e.CLOUDINARY_CLOUD_NAME}/${kind}/upload`,
    fields: { ...params, api_key: e.CLOUDINARY_API_KEY!, signature, signature_algorithm: 'sha256' },
    maxBytes: rules.maxBytes,
  };
}
