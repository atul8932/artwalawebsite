'use client';
import { adminFetch } from '../client';
import type { MediaAssetDTO, MediaKind } from './types';

type Config =
  | { provider: 'local'; maxBytes: number }
  | {
      provider: 'cloudinary';
      maxBytes: number;
      cloudinary: { uploadUrl: string; fields: Record<string, string | number> };
    }
  | { provider: 'none'; maxBytes: 0; message: string };

export const ACCEPT: Record<MediaKind, string> = {
  IMAGE: 'image/jpeg,image/png,image/webp,image/gif,image/avif',
  VIDEO: 'video/mp4,video/quicktime,video/webm',
};

function xhrUpload(
  url: string,
  body: FormData,
  onProgress?: (pct: number) => void,
  headers: Record<string, string> = {},
) {
  return new Promise<unknown>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', url);
    Object.entries(headers).forEach(([k, v]) => x.setRequestHeader(k, v));
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    x.onload = () => {
      let j: {
        ok?: boolean;
        data?: unknown;
        error?: { message?: string } | string;
        secure_url?: string;
      } | null = null;
      try {
        j = JSON.parse(x.responseText);
      } catch {
        /* non-JSON */
      }
      if (x.status >= 200 && x.status < 300) resolve(j);
      else
        reject(
          new Error(
            (typeof j?.error === 'object' ? j?.error?.message : j?.error) || `Upload failed (${x.status})`,
          ),
        );
    };
    x.onerror = () => reject(new Error('Network error during upload. Internet check karo.'));
    x.send(body);
  });
}

/** Uploads one file to this site's storage (local disk or Cloudinary) and returns the library record. */
export async function uploadMedia(
  file: File,
  kind: MediaKind,
  opts: { alt?: string; onProgress?: (pct: number) => void } = {},
): Promise<MediaAssetDTO> {
  const cfg = await adminFetch<Config>(
    `/api/admin/media/upload-config?kind=${kind === 'VIDEO' ? 'video' : 'image'}`,
  );
  if (cfg.provider === 'none') throw new Error(cfg.message);
  if (file.size > cfg.maxBytes)
    throw new Error(`"${file.name}" bahut badi hai (max ${Math.round(cfg.maxBytes / 1024 / 1024)} MB).`);
  if (cfg.provider === 'local') {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('kind', kind === 'VIDEO' ? 'video' : 'image');
    if (opts.alt) fd.append('alt', opts.alt);
    const r = (await xhrUpload('/api/admin/media', fd, opts.onProgress)) as { data: MediaAssetDTO };
    return r.data;
  }
  const fd = new FormData();
  Object.entries(cfg.cloudinary.fields).forEach(([k, v]) => fd.append(k, String(v)));
  fd.append('file', file);
  const c = (await xhrUpload(cfg.cloudinary.uploadUrl, fd, opts.onProgress)) as {
    secure_url: string;
    public_id: string;
    resource_type: 'image' | 'video';
    format: string;
    bytes: number;
    width?: number;
    height?: number;
    original_filename?: string;
  };
  return adminFetch<MediaAssetDTO>('/api/admin/media/register', {
    body: {
      ...c,
      width: c.width ?? null,
      height: c.height ?? null,
      original_filename: file.name,
      alt: opts.alt ?? null,
    },
  });
}

export function prettyBytes(n: number) {
  return n > 1024 * 1024 ? (n / 1024 / 1024).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
}

export function youtubeThumb(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/)([\w-]{6,20})/);
  return m ? `https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg` : null;
}
