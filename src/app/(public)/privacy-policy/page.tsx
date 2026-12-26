import type { Metadata } from 'next';
import { DocPage, PlainText } from '@/components/shared/DocPage';
import { getSiteContentSafe } from '@/features/content/safe';

export const revalidate = 300;
export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'Artwala Academy aapka data kaise collect aur use karti hai.',
  alternates: { canonical: '/privacy-policy' },
};

export default async function PrivacyPolicyPage() {
  const c = await getSiteContentSafe();
  const b = c.business;
  return (
    <DocPage title="Privacy Policy" path="/privacy-policy" content={c} template={!c.policies.privacyText}>
      {c.policies.privacyText ? (
        <PlainText text={c.policies.privacyText} />
      ) : (
        <>
          <p>
            {b.legalName ?? b.brandName} (&quot;hum&quot;) aapki privacy ka dhyan rakhte hain. Yeh policy
            batati hai ki hum kaunsa personal data lete hain, kyun lete hain aur aapke kya rights hain
            (Digital Personal Data Protection Act, 2023 sahit applicable Indian law ke anusaar).
          </p>
          <h2>1. Hum kya data lete hain</h2>
          <ul>
            <li>Enrollment form: naam, WhatsApp number, email, chuna hua plan.</li>
            <li>
              Payment: Razorpay payment/order ID, amount, status, payment method type. Card number, CVV, UPI
              PIN ya bank login hum kabhi store nahi karte — yeh Razorpay handle karta hai.
            </li>
            <li>Consent records: aapne kis cheez ke liye kab consent diya (terms, optional marketing).</li>
            <li>
              Technical: campaign source (UTM), browser type, aur IP address ka ek one-way hashed roop
              (security/fraud prevention ke liye).
            </li>
            <li>
              Optional analytics cookies (Google Analytics / Meta Pixel) — sirf tab jab aap &quot;Accept&quot;
              karte ho.
            </li>
          </ul>
          <h2>2. Data kyun use hota hai</h2>
          <ul>
            <li>Aapka enrollment, payment confirmation, receipt/invoice aur course access dena.</li>
            <li>Course se judi zaroori messages (WhatsApp/email) — yeh transactional hain.</li>
            <li>
              Offers/updates — sirf agar aapne optional marketing consent diya ho. Aap kabhi bhi mana kar
              sakte ho.
            </li>
            <li>Fraud rokna, legal/tax records rakhna.</li>
          </ul>
          <h2>3. Kis ke saath share hota hai (service providers)</h2>
          <p>
            Razorpay (payments), email provider (Resend), WhatsApp Business Platform (Meta), hosting/database
            providers, Cloudinary (media), error monitoring (Sentry), aur — consent ke baad — Google Analytics
            / Meta. Hum aapka data bechte nahi hain.
          </p>
          <h2>4. Kitne time tak</h2>
          <p>
            Enrollment aur payment records tax/legal requirements ke hisaab se (usually 8 saal) rakhe jaate
            hain. Jo leads enroll nahi karte unka data 12 mahine baad delete/anonymise kiya jaata hai.
          </p>
          <h2>5. Aapke rights</h2>
          <p>
            Aap apne data ka access, correction, deletion, consent withdraw aur grievance redressal maang
            sakte ho. Iske liye neeche diye contact pe likho.
          </p>
          <h2>6. Bachche (18 se kam)</h2>
          <p>
            Agar student 18 saal se kam hai, to enrollment aur payment parent/guardian ki consent se hi hona
            chahiye.
          </p>
          <h2>7. Contact{b.grievanceOfficerName ? ' / Grievance Officer' : null}</h2>
          <p>
            {b.grievanceOfficerName ? `${b.grievanceOfficerName} · ` : null}
            <a href={`mailto:${b.grievanceOfficerEmail ?? b.supportEmail}`}>
              {b.grievanceOfficerEmail ?? b.supportEmail}
            </a>
            {b.registeredAddress ? ` · Address: ${b.registeredAddress}` : null}
          </p>
        </>
      )}
    </DocPage>
  );
}
