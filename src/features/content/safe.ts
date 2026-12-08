import 'server-only';
import { getSiteContent } from './service';
import { DEFAULT_SITE_CONTENT, type SiteContent } from './schema';
import { logger } from '@/lib/logger';

/** Content for static pages; falls back to defaults if the database is unreachable. */
export async function getSiteContentSafe(): Promise<SiteContent> {
  try {
    return await getSiteContent();
  } catch (err) {
    logger.error('site content unavailable', { error: err });
    return DEFAULT_SITE_CONTENT;
  }
}
