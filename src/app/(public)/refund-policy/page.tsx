import type { Metadata } from 'next';
import Link from 'next/link';
import { DocPage, PlainText } from '@/components/shared/DocPage';
import { getSiteContentSafe } from '@/features/content/safe';
import { whatsappHref } from '@/utils/phone';

export const revalidate = 300;
export const metadata: Metadata = {
  title: 'Refund Policy',
  description: 'Artwala Academy refund aur cancellation policy.',
  alternates: { canonical: '/refund-policy' },
};

export default async function RefundPolicyPage() {
  const c = await getSiteContentSafe();
  const b = c.business;
  const officer = [b.grievanceOfficerName, b.grievanceOfficerEmail].filter(Boolean).join(', ');
  const grievance = [
    officer ? `Grievance Officer: ${officer}` : null,
    b.registeredAddress ? `Registered address: ${b.registeredAddress}` : null,
  ].filter(Boolean);
  return (
    <DocPage
      title="Refund & Cancellation Policy"
      path="/refund-policy"
      content={c}
      template={!c.policies.refundPolicyText}
    >
      {c.policies.refundPolicyText ? (
        <PlainText text={c.policies.refundPolicyText} />
      ) : (
        <>
          <p>
            Yeh policy {b.legalName ?? b.brandName} (&quot;Artwala Academy&quot;) ke online portrait course pe
            lagu hoti hai. Course digital hai aur enrollment ke turant baad access diya jaata hai — isliye
            pehle free demo class zaroor dekho.
          </p>
          <h2>1. General rule</h2>
          <p>
            Purchase ke baad course fee normally refund nahi hoti, kyunki digital content aur batch seat
            turant aapke liye reserve ho jaate hain.
          </p>
          <h2>2. Kab full refund milega</h2>
          <ul>
            <li>
              <Link href="/money-back-guarantee">Money-Back Guarantee</Link> (sirf Basic plan) ki saari terms
              poori hui hon.
            </li>
            <li>Ek hi enrollment ke liye galti se duplicate payment ho gaya.</li>
            <li>
              Payment kat gaya par hum aapka seat confirm nahi kar paaye (jaise batch full ho gaya ya
              enrollment band ho gaya).
            </li>
            <li>
              Artwala Academy ne batch cancel kar diya aur aapne kisi aur batch mein shift hona nahi chuna.
            </li>
            <li>
              Hamari taraf se technical problem ki wajah se aapko course access nahi mila aur hum use 7 din
              mein theek nahi kar paaye.
            </li>
          </ul>
          <h2>3. Failed payments</h2>
          <p>
            Agar payment fail hua par paisa kat gaya, to woh aapke bank/UPI provider ke through usually 5–7
            working days mein automatically wapas aa jaata hai.
          </p>
          <h2>4. Refund kaise maange</h2>
          <p>
            Apna Enrollment ID / Razorpay Payment ID ke saath{' '}
            <a href={`mailto:${b.supportEmail}`}>{b.supportEmail}</a> pe email karo
            {whatsappHref(b.whatsappSupport ?? b.phone) ? (
              <>
                {' '}
                ya WhatsApp karo{' '}
                <a
                  href={whatsappHref(b.whatsappSupport ?? b.phone)!}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {b.whatsappSupport ?? b.phone}
                </a>
              </>
            ) : null}
            . Hum 2 working days mein reply karenge. Approved refunds original payment method mein 5–7 working
            days mein process hote hain (Razorpay ke through).
          </p>
          <h2>5. Aapke legal rights</h2>
          <p>
            Yeh policy Consumer Protection Act, 2019 aur applicable Indian law ke tahat aapke kisi bhi
            statutory right ko kam nahi karti.
          </p>
          {grievance.length > 0 && (
            <>
              <h2>6. Grievance</h2>
              <p>{grievance.join(' · ')}</p>
            </>
          )}
        </>
      )}
    </DocPage>
  );
}
