import 'server-only';
import path from 'node:path';
import { mkdir, rm, writeFile, stat } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { env, integrations } from '@/config/env';
import { detectFileType, imageSize, type DetectedType } from './file-type';
import { signUpload } from './cloudinary';

export type StorageProvider = 'local' | 'cloudinary' | 'none';

/**
 * Cloudinary when configured (production). Otherwise local disk — except on Vercel, where the disk is
 * wiped between deployments, so uploads are refused with a clear message instead of silently vanishing.
 */
export function storageProvider(): StorageProvider {
  if (integrations.cloudinary()) return 'cloudinary';
  if (process.env.VERCEL) return 'none';
  return 'local';
}

export function localRoot(): string {
  return path.resolve(process.cwd(), env().MEDIA_LOCAL_DIR);
}

export function maxBytes(kind: 'IMAGE' | 'VIDEO') {
  return (kind === 'IMAGE' ? env().MEDIA_MAX_IMAGE_MB : env().MEDIA_MAX_VIDEO_MB) * 1024 * 1024;
}

export class UploadRejected extends Error {}

export interface StoredFile {
  provider: 'local' | 'cloudinary';
  storageKey: string;
  url: string;
  type: DetectedType;
  bytes: number;
  width: number | null;
  height: number | null;
}

/** Validate by content, then write to <MEDIA_LOCAL_DIR>/<yyyy>/<mm>/<random>.<ext> and return /media/... URL. */
export async function saveLocal(data: Uint8Array, expected?: 'IMAGE' | 'VIDEO'): Promise<StoredFile> {
  const type = detectFileType(data);
  if (!type)
    throw new UploadRejected(
      'Yeh file type allowed nahi hai. Images: JPG, PNG, WebP, GIF, AVIF · Videos: MP4, MOV, WebM.',
    );
  if (expected && type.kind !== expected)
    throw new UploadRejected(
      expected === 'IMAGE' ? 'Yahan image chahiye, video nahi.' : 'Yahan video chahiye, image nahi.',
    );
  if (data.byteLength > maxBytes(type.kind))
    throw new UploadRejected(
      `File bahut badi hai (max ${Math.round(maxBytes(type.kind) / 1024 / 1024)} MB).`,
    );
  const now = new Date();
  const rel = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${randomUUID()}.${type.ext}`;
  const abs = path.join(localRoot(), rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, data, { flag: 'wx' });
  const size = type.kind === 'IMAGE' ? imageSize(data, type.mime) : null;
  return {
    provider: 'local',
    storageKey: rel,
    url: `/media/${rel}`,
    type,
    bytes: data.byteLength,
    width: size?.width ?? null,
    height: size?.height ?? null,
  };
}

/** Resolve a /media/... key to a file path strictly inside the storage root (no traversal). */
export function resolveLocalKey(key: string): string | null {
  if (!/^[A-Za-z0-9/_.-]{1,200}$/.test(key) || key.includes('..') || key.startsWith('/')) return null;
  const root = localRoot();
  const abs = path.resolve(root, key);
  return abs.startsWith(root + path.sep) ? abs : null;
}

export async function deleteStored(provider: string, storageKey: string) {
  if (provider === 'local') {
    const abs = resolveLocalKey(storageKey);
    if (abs) await rm(abs, { force: true });
    return;
  }
  if (provider === 'cloudinary' && integrations.cloudinary()) {
    const [resourceType, ...rest] = storageKey.split('/');
    const publicId = rest.join('/');
    const e = env();
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHash('sha256')
      .update(`public_id=${publicId}&timestamp=${timestamp}${e.CLOUDINARY_API_SECRET}`)
      .digest('hex');
    const body = new URLSearchParams({
      public_id: publicId,
      timestamp: String(timestamp),
      api_key: e.CLOUDINARY_API_KEY!,
      signature,
      signature_algorithm: 'sha256',
    });
    await fetch(`https://api.cloudinary.com/v1_1/${e.CLOUDINARY_CLOUD_NAME}/${resourceType}/destroy`, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(10_000),
    });
  }
}

export async function localFileSize(abs: string) {
  try {
    return (await stat(abs)).size;
  } catch {
    return null;
  }
}

/** What the admin browser should do to upload a file of this kind. */
export function uploadConfig(kind: 'image' | 'video') {
  const provider = storageProvider();
  const limit = maxBytes(kind === 'image' ? 'IMAGE' : 'VIDEO');
  if (provider === 'cloudinary') return { provider, maxBytes: limit, cloudinary: signUpload(kind) };
  if (provider === 'local') return { provider, maxBytes: limit };
  return {
    provider,
    maxBytes: 0,
    message:
      'Uploads need Cloudinary on Vercel (its disk is temporary). Add CLOUDINARY_* settings, or paste a YouTube/https link.',
  };
}
