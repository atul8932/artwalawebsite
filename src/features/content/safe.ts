import 'server-only';
import { loadSiteContentFresh } from './service';
import { DEFAULT_SITE_CONTENT, type SiteContent } from './schema';
import { logger } from '@/lib/logger';

/**
 * Content for static pages; falls back to defaults if the database is unreachable.
 * Skips Redis on purpose: its `no-store` fetch would stop these pages being cached.
 */
export async function getSiteContentSafe(): Promise<SiteContent> {
  try {
    return await loadSiteContentFresh();
  } catch (err) {
    logger.error('site content unavailable', { error: err });
    return DEFAULT_SITE_CONTENT;
  }
}
