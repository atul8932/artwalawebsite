import 'server-only';
import { env } from '@/config/env';
import { safeEqual } from './crypto';

/** Vercel Cron (and any external scheduler) sends `Authorization: Bearer <CRON_SECRET>`. */
export function isAuthorizedCron(req: Request): boolean {
  const secret = env().CRON_SECRET;
  if (!secret) return false;
  const h = req.headers.get('authorization') ?? '';
  return safeEqual(h, `Bearer ${secret}`);
}
