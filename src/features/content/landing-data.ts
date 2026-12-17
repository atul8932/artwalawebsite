import 'server-only';
import { logger } from '@/lib/logger';
import {
  loadPublicAvailability,
  loadPublicBatch,
  type PublicAvailability,
  type PublicBatch,
} from '@/features/batches/service';
import {
  loadMentors,
  loadPublishedArtworks,
  loadPublishedTestimonials,
  loadSiteContentFresh,
  type PublicArtwork,
  type PublicMentor,
  type PublicTestimonial,
} from './service';
import { DEFAULT_SITE_CONTENT, type SiteContent } from './schema';
import { mondayAfterClose, nextSundayCloseUtc, formatShortDateIST, weekdayIST } from '@/utils/time';

export interface LandingData {
  content: SiteContent;
  batch: PublicBatch;
  /** null when the real number is unknown (DB unreachable) — the UI then shows "–", never a made-up number. */
  availability: PublicAvailability | null;
  testimonials: PublicTestimonial[];
  beforeAfter: PublicArtwork[];
  masterpieces: PublicArtwork[];
  mentors: PublicMentor[];
  /** false when the data came from the static fallback (checkout will explain enrollment is unavailable). */
  live: boolean;
}

/**
 * Display-only fallback if the database is unreachable at render time. It reproduces the original
 * prototype's published rule (closes Sunday 23:59 IST, starts Monday) and prices; checkout itself
 * always re-validates against the database and refuses if the batch isn't really open.
 */
function fallbackBatch(now = new Date()): PublicBatch {
  const close = nextSundayCloseUtc(now);
  const start = mondayAfterClose(close);
  return {
    id: 'fallback',
    label: 'Next Batch',
    startDateText: formatShortDateIST(start),
    startWeekday: weekdayIST(start),
    startsAt: start.toISOString(),
    enrollmentClosesAt: close.toISOString(),
    enrollmentOpen: false,
    totalCapacity: 200,
    proCapacity: 25,
    accessDays: 90,
    totalClasses: 45,
    plans: {
      BASIC: { amountPaise: 149_900, compareAtPaise: 199_900, tier: 'LAUNCH', active: true },
      PRO: { amountPaise: 399_900, compareAtPaise: null, tier: 'REGULAR', active: true },
    },
    ladder: [
      { tier: 'LAUNCH', amountPaise: 149_900, state: 'now', soldOut: false, endsAt: close.toISOString() },
      { tier: 'REGULAR', amountPaise: 199_900, state: 'coming', soldOut: false, endsAt: null },
    ],
  };
}

async function safe<T>(label: string, p: Promise<T>, fallback: T): Promise<[T, boolean]> {
  try {
    return [await p, true];
  } catch (err) {
    logger.error(`landing data: ${label} unavailable`, { error: err });
    return [fallback, false];
  }
}

// Reads the database directly, not Redis: the Redis client's fetches are `no-store`, which would make
// Next.js re-render the page on every visit. The page itself is the cache (`revalidate = 30`).
export async function getLandingData(): Promise<LandingData> {
  const [[content], [batch, batchOk], [testimonials], [artworks], [mentors]] = await Promise.all([
    safe('content', loadSiteContentFresh(), DEFAULT_SITE_CONTENT),
    safe('batch', loadPublicBatch(), null),
    safe('testimonials', loadPublishedTestimonials(), []),
    safe('artworks', loadPublishedArtworks(), { beforeAfter: [], masterpieces: [] }),
    safe('mentors', loadMentors(), []),
  ]);
  const b = batch ?? fallbackBatch();
  const [availability] = batch ? await safe('availability', loadPublicAvailability(batch.id), null) : [null];
  return {
    content,
    batch: b,
    availability,
    testimonials,
    beforeAfter: artworks.beforeAfter,
    masterpieces: artworks.masterpieces,
    mentors,
    live: batchOk && batch !== null,
  };
}
