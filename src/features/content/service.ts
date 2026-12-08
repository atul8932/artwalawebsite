import 'server-only';
import { db } from '@/lib/database/prisma';
import { cached, CacheKeys, invalidate } from '@/lib/cache';
import { env } from '@/config/env';
import {
  DEFAULT_SITE_CONTENT,
  mergeSiteContent,
  siteContentSchema,
  type SiteContent,
  siteContentPatchSchema,
} from './schema';
import type { z } from 'zod';

const KEY = 'site-content';

export async function loadSiteContentFresh(): Promise<SiteContent> {
  const row = await db().siteSetting.findUnique({ where: { key: KEY } });
  if (!row) return DEFAULT_SITE_CONTENT;
  const parsed = siteContentSchema.safeParse(row.value);
  return parsed.success ? parsed.data : DEFAULT_SITE_CONTENT;
}

export function getSiteContent(): Promise<SiteContent> {
  return cached(CacheKeys.siteContent, env().CACHE_TTL_SETTINGS, loadSiteContentFresh);
}

export async function updateSiteContent(patch: z.infer<typeof siteContentPatchSchema>, adminId: string) {
  const current = await loadSiteContentFresh();
  const next = mergeSiteContent(current, patch);
  await db().$transaction([
    db().siteSetting.upsert({
      where: { key: KEY },
      create: { key: KEY, value: next as object, updatedById: adminId },
      update: { value: next as object, updatedById: adminId },
    }),
    db().auditLog.create({
      data: {
        actorType: 'ADMIN',
        actorId: adminId,
        action: 'CONTENT_UPDATED',
        entityType: 'SiteSetting',
        entityId: KEY,
        metadata: { sections: Object.keys(patch) },
      },
    }),
  ]);
  await invalidate(CacheKeys.siteContent);
  return next;
}

export interface PublicTestimonial {
  id: string;
  studentName: string | null;
  videoUrl: string;
  posterUrl: string | null;
  caption: string | null;
}
export interface PublicArtwork {
  id: string;
  studentName: string;
  age: number | null;
  city: string | null;
  batchLabel: string | null;
  imageUrl: string;
  beforeImageUrl: string | null;
  imageAlt: string | null;
}
export interface PublicMentor {
  slug: string;
  name: string;
  degrees: string;
  bio: string;
  photoUrl: string | null;
  photoAlt: string | null;
}

export function getPublishedTestimonials(): Promise<PublicTestimonial[]> {
  return cached(CacheKeys.testimonials, env().CACHE_TTL_TESTIMONIALS, () =>
    db().testimonial.findMany({
      where: { isPublished: true },
      orderBy: { sortOrder: 'asc' },
      take: 12,
      select: { id: true, studentName: true, videoUrl: true, posterUrl: true, caption: true },
    }),
  );
}

/** Only artworks whose student consented to public display are ever shown. */
export function getPublishedArtworks(): Promise<{
  beforeAfter: PublicArtwork[];
  masterpieces: PublicArtwork[];
}> {
  return cached(CacheKeys.artworks, env().CACHE_TTL_TESTIMONIALS, async () => {
    const rows = await db().studentArtwork.findMany({
      where: { isPublished: true, consentConfirmed: true },
      orderBy: { sortOrder: 'asc' },
      take: 120,
    });
    const pick = (r: (typeof rows)[number]): PublicArtwork => ({
      id: r.id,
      studentName: r.studentName,
      age: r.age,
      city: r.city,
      batchLabel: r.batchLabel,
      imageUrl: r.imageUrl,
      beforeImageUrl: r.beforeImageUrl,
      imageAlt: r.imageAlt,
    });
    return {
      beforeAfter: rows
        .filter((r) => r.kind === 'BEFORE_AFTER' && r.beforeImageUrl)
        .map(pick)
        .slice(0, 6),
      masterpieces: rows
        .filter((r) => r.kind === 'MASTERPIECE')
        .map(pick)
        .slice(0, 40),
    };
  });
}

export function getMentors(): Promise<PublicMentor[]> {
  return cached(CacheKeys.mentors, env().CACHE_TTL_COURSE, () =>
    db().mentor.findMany({
      orderBy: { sortOrder: 'asc' },
      select: { slug: true, name: true, degrees: true, bio: true, photoUrl: true, photoAlt: true },
    }),
  );
}

export async function invalidateContentCaches() {
  await invalidate(CacheKeys.testimonials, CacheKeys.artworks, CacheKeys.mentors, CacheKeys.siteContent);
}
