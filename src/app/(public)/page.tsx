import type { Metadata } from 'next';
import { getLandingData } from '@/features/content/landing-data';
import { siteUrl } from '@/config/site';
import { formatINR } from '@/utils/money';
import { IconSprite } from '@/components/landing/IconSprite';
import { AnnouncementBar } from '@/components/landing/AnnouncementBar';
import { Navbar } from '@/components/landing/Navbar';
import { HeroSection } from '@/components/landing/HeroSection';
import { SocialProof } from '@/components/landing/SocialProof';
import { BeforeAfterSection } from '@/components/landing/BeforeAfterSection';
import { DemoVideo } from '@/components/landing/DemoVideo';
import { SeekhogeSection } from '@/components/landing/SeekhogeSection';
import { GuaranteeSection } from '@/components/landing/GuaranteeSection';
import { TestimonialsSection } from '@/components/landing/TestimonialsSection';
import { MasterpieceMarquee } from '@/components/landing/MasterpieceMarquee';
import { CourseEligibility } from '@/components/landing/CourseEligibility';
import { HybridLearningSection } from '@/components/landing/HybridLearningSection';
import { CredibilitySection } from '@/components/landing/CredibilitySection';
import { MentorSection } from '@/components/landing/MentorSection';
import { CareerSection } from '@/components/landing/CareerSection';
import { PricingSection } from '@/components/landing/PricingSection';
import { FAQSection } from '@/components/landing/FAQSection';
import { FinalCTA } from '@/components/landing/FinalCTA';
import { Footer } from '@/components/landing/Footer';
import { StickyEnrollmentBar } from '@/components/landing/StickyEnrollmentBar';
import { DemoNotificationToast } from '@/components/landing/DemoNotificationToast';
import { CheckoutRoot } from '@/components/checkout/CheckoutRoot';
import { RevealController } from '@/components/shared/RevealController';
import { BatchRefresher } from '@/components/shared/BatchRefresher';
import { ConsentAndAnalytics } from '@/components/shared/ConsentAndAnalytics';
import { JsonLd, landingStructuredData } from '@/components/shared/JsonLd';

// Static HTML at the edge, regenerated in the background at most every 30 s (and on admin changes).
export const revalidate = 30;

export const metadata: Metadata = {
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: 'Artwala Academy',
    title: 'Sirf 75 Classes mein Zero se Realistic Portrait 🎨 · Artwala Academy',
    description:
      '75 classes mein zero se realistic portrait. Harsh Vardhan aur Megha Sharma ke saath, Hinglish mein.',
    locale: 'en_IN',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: 'Artwala Academy — Zero se Realistic Portrait',
      },
    ],
  },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true },
};

export default async function HomePage() {
  const data = await getLandingData();
  const { batch, content } = data;
  const basic = batch.plans.BASIC;
  const gstInvoice =
    content.tax.gstRegistered && Boolean(content.business.gstin) && content.tax.gstRatePercent != null;

  return (
    <>
      <IconSprite />
      <AnnouncementBar batch={batch} />
      <Navbar />
      <main id="top">
        <HeroSection data={data} />
        <SocialProof content={content} />
        <BeforeAfterSection items={data.beforeAfter} />
        <DemoVideo content={content} />
        <SeekhogeSection />
        <GuaranteeSection batch={batch} />
        <MasterpieceMarquee items={data.masterpieces} />
        <TestimonialsSection items={data.testimonials} content={content} />
        <CourseEligibility />
        <HybridLearningSection />
        <CredibilitySection content={content} />
        <MentorSection mentors={data.mentors} />
        <CareerSection />
        <PricingSection data={data} />
        <FAQSection faqs={content.faqs} />
        <FinalCTA batch={batch} />
      </main>
      <Footer content={content} />
      <DemoNotificationToast />
      <StickyEnrollmentBar
        priceText={basic ? formatINR(basic.amountPaise) : ''}
        compareText={basic?.compareAtPaise ? formatINR(basic.compareAtPaise) : null}
        closesAt={batch.enrollmentClosesAt}
      />
      <CheckoutRoot
        config={{
          basicPriceText: basic ? formatINR(basic.amountPaise) : null,
          proPriceText: batch.plans.PRO?.active ? formatINR(batch.plans.PRO.amountPaise) : null,
          proCapacity: batch.proCapacity,
          batchLabel: batch.label,
          startDateText: batch.startDateText,
          invoiceLabel: gstInvoice
            ? 'Payment ke baad GST invoice download karo'
            : 'Payment ke baad receipt download karo',
          appLinks: { android: content.apps.androidUrl, ios: content.apps.iosUrl, web: content.apps.webUrl },
          loginInstructions: content.apps.loginInstructions,
        }}
      />
      <RevealController />
      <BatchRefresher closesAt={batch.enrollmentClosesAt} />
      <ConsentAndAnalytics
        gaId={process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || undefined}
        pixelId={process.env.NEXT_PUBLIC_META_PIXEL_ID || undefined}
      />
      <JsonLd data={landingStructuredData(data, siteUrl())} />
    </>
  );
}
