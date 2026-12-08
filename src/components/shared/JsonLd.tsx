import type { LandingData } from '@/features/content/landing-data';

/** Serialises JSON-LD safely (escapes "<" so content can never close the script tag). */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}

/**
 * Organization + Course (with Offers) + FAQPage. Only verified, admin-entered facts are used.
 * No aggregateRating/review markup is emitted (we don't fabricate ratings). Structured data does not
 * guarantee rich results.
 */
export function landingStructuredData(d: LandingData, base: string) {
  const { content, batch } = d;
  const org = {
    '@type': 'EducationalOrganization',
    '@id': base + '/#org',
    name: content.business.brandName,
    url: base + '/',
    email: content.business.supportEmail,
    ...(content.business.phone ? { telephone: content.business.phone } : {}),
    ...(content.business.registeredAddress ? { address: content.business.registeredAddress } : {}),
    sameAs: [
      content.social.youtubeUrl,
      content.social.instagramHarshUrl,
      content.social.instagramMeghaUrl,
      content.social.facebookUrl,
    ],
    founder: [
      { '@type': 'Person', name: 'Harsh Vardhan Tengauria' },
      { '@type': 'Person', name: 'Megha Sharma' },
    ],
  };
  const offer = (name: string, paise: number) => ({
    '@type': 'Offer',
    name,
    price: (paise / 100).toFixed(2),
    priceCurrency: 'INR',
    category: 'Paid',
    url: base + '/#pricing',
    availability: batch.enrollmentOpen ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
    validThrough: batch.enrollmentClosesAt,
  });
  const offers = [
    batch.plans.BASIC ? offer('Basic', batch.plans.BASIC.amountPaise) : null,
    batch.plans.PRO?.active ? offer('Pro', batch.plans.PRO.amountPaise) : null,
  ].filter(Boolean);
  const course = {
    '@type': 'Course',
    '@id': base + '/#course',
    name: 'Zero se Realistic Portrait',
    description: `${batch.totalClasses} recorded classes + LIVE doubt sessions. Zero se realistic portrait drawing, Hinglish mein.`,
    inLanguage: 'hi-Latn',
    provider: { '@id': base + '/#org' },
    offers,
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'Online',
      startDate: batch.startsAt,
      // From the published copy: "Every day 1 new class unlock (Mon–Fri)".
      courseSchedule: {
        '@type': 'Schedule',
        repeatFrequency: 'Daily',
        byDay: [
          'https://schema.org/Monday',
          'https://schema.org/Tuesday',
          'https://schema.org/Wednesday',
          'https://schema.org/Thursday',
          'https://schema.org/Friday',
        ],
        repeatCount: batch.totalClasses,
        startDate: batch.startsAt.slice(0, 10),
      },
      instructor: [
        { '@type': 'Person', name: 'Harsh Vardhan Tengauria' },
        { '@type': 'Person', name: 'Megha Sharma' },
      ],
    },
  };
  const faq = {
    '@type': 'FAQPage',
    mainEntity: content.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
  return { '@context': 'https://schema.org', '@graph': [org, course, faq] };
}

export function breadcrumbLd(base: string, name: string, path: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: base + '/' },
      { '@type': 'ListItem', position: 2, name, item: base + path },
    ],
  };
}
