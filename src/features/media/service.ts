import 'server-only';
import { z } from 'zod';
import { db } from '@/lib/database/prisma';
import { env } from '@/config/env';
import { Errors } from '@/lib/http';
import { loadSiteContentFresh } from '@/features/content/service';
import { SINGLE_SLOT_GROUPS } from '@/features/content/media-slots';
import { deleteStored, type StoredFile } from '@/lib/media/storage';
import type { AdminContext } from '@/lib/auth/session';

export interface MediaUsage {
  label: string;
  section: string;
}

/** Every place a URL is used on the public site (content settings + collections). */
export async function usageMap(): Promise<Map<string, MediaUsage[]>> {
  const map = new Map<string, MediaUsage[]>();
  const add = (url: string | null | undefined, u: MediaUsage) => {
    if (!url) return;
    map.set(url, [...(map.get(url) ?? []), u]);
  };
  const [content, testimonials, artworks, mentors] = await Promise.all([
    loadSiteContentFresh(),
    db().testimonial.findMany({
      select: { videoUrl: true, posterUrl: true, studentName: true, sortOrder: true },
    }),
    db().studentArtwork.findMany({
      select: { kind: true, imageUrl: true, beforeImageUrl: true, studentName: true },
    }),
    db().mentor.findMany({ select: { photoUrl: true, name: true } }),
  ]);
  for (const g of SINGLE_SLOT_GROUPS)
    for (const s of g.slots) add(content.media[s.key], { label: s.label, section: g.section });
  for (const t of testimonials) {
    const who = t.studentName ?? `#${t.sortOrder + 1}`;
    add(t.videoUrl, { label: `Testimonial video — ${who}`, section: 'Video testimonials' });
    add(t.posterUrl, { label: `Testimonial poster — ${who}`, section: 'Video testimonials' });
  }
  for (const a of artworks) {
    if (a.kind === 'BEFORE_AFTER') {
      add(a.beforeImageUrl, { label: `Before (Class 1) — ${a.studentName}`, section: 'Before → After' });
      add(a.imageUrl, { label: `After (final) — ${a.studentName}`, section: 'Before → After' });
    } else add(a.imageUrl, { label: `Masterpiece — ${a.studentName}`, section: 'Masterpieces' });
  }
  for (const m of mentors) add(m.photoUrl, { label: `Mentor photo — ${m.name}`, section: 'Mentors' });
  return map;
}

export async function listMedia(opts: { kind?: 'IMAGE' | 'VIDEO'; page?: number; pageSize?: number }) {
  const pageSize = Math.min(opts.pageSize ?? 60, 200);
  const page = Math.max(1, opts.page ?? 1);
  const where = opts.kind ? { kind: opts.kind } : {};
  const [rows, total, usage] = await Promise.all([
    db().mediaAsset.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: pageSize,
      skip: (page - 1) * pageSize,
    }),
    db().mediaAsset.count({ where }),
    usageMap(),
  ]);
  return { rows: rows.map((r) => ({ ...r, usedIn: usage.get(r.url) ?? [] })), total, page, pageSize };
}

export async function recordAsset(
  f: StoredFile,
  originalName: string,
  admin: AdminContext,
  alt?: string | null,
) {
  const asset = await db().mediaAsset.create({
    data: {
      kind: f.type.kind,
      provider: f.provider,
      storageKey: f.storageKey,
      url: f.url,
      originalName: originalName.replace(/[^\w.\- ()]/g, '_').slice(0, 120) || 'upload',
      mimeType: f.type.mime,
      bytes: f.bytes,
      width: f.width,
      height: f.height,
      alt: alt?.slice(0, 200) || null,
      uploadedById: admin.adminId,
    },
  });
  await db().auditLog.create({
    data: {
      actorType: 'ADMIN',
      actorId: admin.adminId,
      action: 'MEDIA_UPLOADED',
      entityType: 'MediaAsset',
      entityId: asset.id,
      metadata: { kind: asset.kind, bytes: asset.bytes, provider: asset.provider },
    },
  });
  return asset;
}

/** After a direct browser → Cloudinary upload: verify the result belongs to OUR cloud and folder, then record it. */
export const cloudinaryRegisterSchema = z.object({
  secure_url: z.string().url().max(500),
  public_id: z.string().min(1).max(300),
  resource_type: z.enum(['image', 'video']),
  format: z.string().max(10),
  bytes: z.number().int().positive(),
  width: z.number().int().positive().nullable().optional(),
  height: z.number().int().positive().nullable().optional(),
  original_filename: z.string().max(200).optional(),
  alt: z.string().max(200).nullable().optional(),
});

export async function registerCloudinary(
  input: z.infer<typeof cloudinaryRegisterSchema>,
  admin: AdminContext,
) {
  const e = env();
  const prefix = `https://res.cloudinary.com/${e.CLOUDINARY_CLOUD_NAME}/${input.resource_type}/upload/`;
  if (
    !e.CLOUDINARY_CLOUD_NAME ||
    !input.secure_url.startsWith(prefix) ||
    !input.public_id.startsWith(e.CLOUDINARY_UPLOAD_FOLDER + '/')
  )
    throw Errors.validation('Upload result does not belong to this site’s Cloudinary folder.');
  const allowed =
    input.resource_type === 'image' ? ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'] : ['mp4', 'mov', 'webm'];
  if (!allowed.includes(input.format.toLowerCase())) throw Errors.validation('File type not allowed.');
  return recordAsset(
    {
      provider: 'cloudinary',
      storageKey: `${input.resource_type}/${input.public_id}`,
      url: input.secure_url,
      type: {
        kind: input.resource_type === 'image' ? 'IMAGE' : 'VIDEO',
        mime: `${input.resource_type}/${input.format}`,
        ext: input.format,
      },
      bytes: input.bytes,
      width: input.width ?? null,
      height: input.height ?? null,
    },
    input.original_filename ?? 'upload',
    admin,
    input.alt,
  );
}

export async function updateAlt(id: string, alt: string | null, admin: AdminContext) {
  const a = await db().mediaAsset.update({ where: { id }, data: { alt: alt?.trim().slice(0, 200) || null } });
  await db().auditLog.create({
    data: {
      actorType: 'ADMIN',
      actorId: admin.adminId,
      action: 'MEDIA_ALT_UPDATED',
      entityType: 'MediaAsset',
      entityId: id,
    },
  });
  return a;
}

/** Deleting a file that's still on the website is refused (with the list of places to change first). */
export async function deleteMedia(id: string, admin: AdminContext) {
  const asset = await db().mediaAsset.findUnique({ where: { id } });
  if (!asset) throw Errors.notFound('File not found.');
  const used = (await usageMap()).get(asset.url) ?? [];
  if (used.length)
    throw Errors.conflict(
      'MEDIA_IN_USE',
      'Yeh file abhi website pe use ho rahi hai: ' +
        used.map((u) => u.label).join(', ') +
        '. Pehle wahan se hatao.',
    );
  await db().mediaAsset.delete({ where: { id } });
  await deleteStored(asset.provider, asset.storageKey).catch(() => {});
  await db().auditLog.create({
    data: {
      actorType: 'ADMIN',
      actorId: admin.adminId,
      action: 'MEDIA_DELETED',
      entityType: 'MediaAsset',
      entityId: id,
      metadata: { url: asset.url },
    },
  });
}
