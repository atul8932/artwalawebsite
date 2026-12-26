import type { Metadata } from 'next';
import { DocPage } from '@/components/shared/DocPage';
import { getSiteContentSafe } from '@/features/content/safe';
import { whatsappHref } from '@/utils/phone';

export const revalidate = 300;
export const metadata: Metadata = {
  title: 'Money-Back Guarantee: Terms',
  description:
    'Artwala Academy money-back guarantee ki terms: kab poori fee wapas milegi aur claim kaise kare.',
  alternates: { canonical: '/money-back-guarantee' },
};

const CLAIM_WHATSAPP = '+91 75056 69321';

export default async function MoneyBackGuaranteePage() {
  const content = await getSiteContentSafe();
  return (
    <DocPage title="Money-Back Guarantee: Terms" path="/money-back-guarantee" content={content}>
      <p>
        <b>Yeh guarantee sirf Basic plan par hai.</b> Pro plan par lagu nahi hai.
      </p>
      <ul className="terms-list">
        <li>✅ Pehle hafte mein apni starting drawing submit karo</li>
        <li>✅ Saari classes dekho aur kam se kam 90% classwork khud karke submit karo</li>
        <li>✅ Course ke baad final drawing bhejo, hum dono ko compare karenge</li>
        <li>✅ 50% se kam improvement hua, to poori fee wapas</li>
      </ul>
      <ul className="terms-list">
        <li>❌ Classwork adhoora ho ya proof na ho, to refund nahi milega</li>
        <li>❌ Sirf &quot;perfect portrait nahi bana&quot; refund ka reason nahi hai</li>
      </ul>
      <p>Improvement 2 mentors check karenge: proportion, outline, shading, features aur finishing par.</p>
      <p>
        <b>Claim:</b> course khatam hone ke 15 din ke andar, WhatsApp{' '}
        <a href={whatsappHref(CLAIM_WHATSAPP)!} target="_blank" rel="noopener noreferrer">
          {CLAIM_WHATSAPP}
        </a>
      </p>
    </DocPage>
  );
}
