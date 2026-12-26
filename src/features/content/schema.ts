import { z } from 'zod';
import { mediaUrlSchema } from '@/lib/media/url';

/**
 * Admin-editable public site content. Defaults reproduce the original HTML exactly.
 * Anything business/legal that the original marked "[add]" defaults to null and is flagged by
 * `scripts/check-production-readiness.ts` until a real value is entered in /admin/content.
 */
const url = z.string().trim().url().max(500);
const optUrl = url.nullable().default(null);
const optMedia = mediaUrlSchema.nullable().default(null);
const optStr = (max = 300) => z.string().trim().max(max).nullable().default(null);

export const faqItemSchema = z.object({
  q: z.string().trim().min(3).max(200),
  a: z.string().trim().min(3).max(1200),
});

export const siteContentSchema = z.object({
  business: z
    .object({
      brandName: z.string().trim().min(2).max(80).default('Artwala Academy'),
      legalName: optStr(120), // registered business / proprietor name for invoices & policies
      founders: z.string().trim().max(160).default('Harsh Vardhan Tengauria & Megha Sharma'),
      supportEmail: z.string().trim().email().max(120).default('artwalaacademy@gmail.com'),
      phone: optStr(30),
      whatsappSupport: optStr(30),
      registeredAddress: optStr(400),
      gstin: z
        .string()
        .trim()
        .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Invalid GSTIN format')
        .nullable()
        .default(null),
      grievanceOfficerName: optStr(120),
      grievanceOfficerEmail: z.string().trim().email().max(120).nullable().default(null),
    })
    .prefault({}),
  tax: z
    .object({
      /** Only issue a "Tax Invoice" when GST registration is real and configured. */
      gstRegistered: z.boolean().default(false),
      gstRatePercent: z.number().min(0).max(28).nullable().default(null),
      sacCode: optStr(12),
      placeOfSupplyState: optStr(60),
      pricesIncludeGst: z.boolean().default(true),
      invoicePrefix: z
        .string()
        .trim()
        .regex(/^[A-Z0-9-]{1,10}$/)
        .default('AW'),
    })
    .prefault({}),
  social: z
    .object({
      youtubeUrl: url.default('https://www.youtube.com/@Artwala_Academy'),
      instagramHarshUrl: url.default('https://www.instagram.com/harsh_vardhan0.2/'),
      instagramHarshHandle: z.string().trim().max(60).default('@harsh_vardhan0.2'),
      instagramMeghaUrl: url.default('https://www.instagram.com/megha_sharma0.1/'),
      instagramMeghaHandle: z.string().trim().max(60).default('@megha_sharma0.1'),
      facebookUrl: url.default('https://www.facebook.com/artwalaacademy'),
      googleUrl: url.default('https://www.google.com/search?q=Artwala+Academy'),
      /** Videos behind the "views" proof line (YouTube or Instagram reel link). */
      noseReelLink: url.default('https://www.instagram.com/reel/C8uA7pFSAfs/'),
      sketchClassLink: url.default('https://youtu.be/8WGSNa7xx_4'),
    })
    .prefault({}),
  /** Public numbers. Keep every number true — the admin form reminds editors of this. */
  stats: z
    .object({
      youtubeSubscribers: z.string().trim().max(20).default('1 Lakh+'),
      instagramHarshFollowers: z.string().trim().max(20).default('2 Lakh+'),
      instagramMeghaFollowers: z.string().trim().max(20).default('7K+'),
      facebookFollowers: z.string().trim().max(20).default('49K'),
      studentsTaught: z.number().int().min(0).max(10_000_000).default(2000),
      noseReelViews: z.string().trim().max(20).default('20M+'),
      sketchClassViews: z.string().trim().max(20).default('8.9 Lakh'),
      googleRating: z.number().min(1).max(5).nullable().default(null),
      googleReviewCount: z.number().int().min(0).nullable().default(null),
      lastVerifiedOn: optStr(30),
    })
    .prefault({}),
  media: z
    .object({
      heroVideoUrl: optMedia,
      heroPosterUrl: optMedia,
      demoVideoUrl: optMedia,
      demoPosterUrl: optMedia,
      noseReelUrl: optMedia,
      noseReelPosterUrl: optMedia,
      sketchClassUrl: optMedia,
      sketchClassPosterUrl: optMedia,
    })
    .prefault({}),
  apps: z
    .object({
      androidUrl: optUrl,
      iosUrl: optUrl,
      webUrl: optUrl,
      loginInstructions: z.string().trim().max(300).default('Isi WhatsApp number se login karo'),
    })
    .prefault({}),
  display: z
    .object({
      /** Show "x/100 seats filled" with the real confirmed count. */
      showSeatsFilled: z.boolean().default(true),
    })
    .prefault({}),
  policies: z
    .object({
      /** Set true only after a lawyer / CA has reviewed the policy pages. */
      legallyReviewed: z.boolean().default(false),
      lastUpdated: z.string().trim().max(30).default('2026-12-08'),
      refundPolicyText: optStr(6000),
      termsText: optStr(12000),
      privacyText: optStr(12000),
    })
    .prefault({}),
  faqs: z
    .array(faqItemSchema)
    .max(30)
    .default([
      {
        q: 'Kya classes live hain?',
        a: 'Classes recorded hain, apne time pe dekho. Doubts ke liye hafte mein 3 baar LIVE sessions, aur miss hua to recording milegi.',
      },
      {
        q: 'YouTube se kyun nahi seekh lein?',
        a: 'YouTube pe koi order, homework ya doubt poochne ki jagah nahi. Yahan step-by-step classes, feedback aur live doubt sessions hain.',
      },
      { q: 'Kabhi drawing nahi ki, kar paunga?', a: 'Bilkul. Course pencil pakadne se shuru hota hai.' },
      { q: 'Roz kitna time dena hoga?', a: 'Class 20–30 min, aur kam se kam 1 ghanta practice.' },
      { q: 'Access kitne din rahega?', a: '3 months. Phone, tablet, laptop, sab pe chalega.' },
      {
        q: 'Basic aur Pro mein kya farak hai?',
        a: 'Pro mein sirf 25 students hote hain: extra live classes, har artwork ka personal review aur personal guidance.',
      },
      {
        q: 'Kya refund milta hai?',
        a: 'Haan, Basic plan par Money-Back Guarantee hai: 50% se kam improvement hua, to poori fee wapas. Terms lagu hain, Money-Back Guarantee page pe dekho.',
      },
      {
        q: 'Payment safe hai? Certificate milega?',
        a: 'Haan, payment Razorpay se 100% safe hai. Course complete hote hi certificate app mein milega.',
      },
    ]),
});

export type SiteContent = z.infer<typeof siteContentSchema>;
export const DEFAULT_SITE_CONTENT: SiteContent = siteContentSchema.parse({});

/** Partial update payload accepted by PATCH /api/admin/content (deep-merged per section). */
export const siteContentPatchSchema = z
  .object({
    business: z.record(z.string(), z.unknown()).optional(),
    tax: z.record(z.string(), z.unknown()).optional(),
    social: z.record(z.string(), z.unknown()).optional(),
    stats: z.record(z.string(), z.unknown()).optional(),
    media: z.record(z.string(), z.unknown()).optional(),
    apps: z.record(z.string(), z.unknown()).optional(),
    display: z.record(z.string(), z.unknown()).optional(),
    policies: z.record(z.string(), z.unknown()).optional(),
    faqs: z.array(faqItemSchema).max(30).optional(),
  })
  .strict();

export function mergeSiteContent(
  current: SiteContent,
  patch: z.infer<typeof siteContentPatchSchema>,
): SiteContent {
  const next: Record<string, unknown> = { ...current };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    next[k] = Array.isArray(v) ? v : { ...(current[k as keyof SiteContent] as object), ...(v as object) };
  }
  return siteContentSchema.parse(next);
}
