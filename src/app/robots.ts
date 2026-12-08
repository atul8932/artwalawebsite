import type { MetadataRoute } from 'next';
import { siteUrl } from '@/config/site';

export default function robots(): MetadataRoute.Robots {
  const production = (process.env.APP_ENV ?? process.env.VERCEL_ENV ?? process.env.NODE_ENV) === 'production';
  if (!production) return { rules: [{ userAgent: '*', disallow: '/' }] }; // keep staging/previews out of Google
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/enroll/', '/offline'] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  };
}
