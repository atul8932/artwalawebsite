import type { Metadata } from 'next';
import Link from 'next/link';
import { DocPage, PlainText, V } from '@/components/shared/DocPage';
import { getSiteContentSafe } from '@/features/content/safe';
import { telHref } from '@/utils/phone';

export const revalidate = 300;
export const metadata: Metadata = {
  title: 'Terms & Conditions',
  description: 'Artwala Academy course terms and conditions.',
  alternates: { canonical: '/terms-and-conditions' },
};

export default async function TermsPage() {
  const c = await getSiteContentSafe();
  const b = c.business;
  return (
    <DocPage
      title="Terms & Conditions"
      path="/terms-and-conditions"
      content={c}
      template={!c.policies.termsText}
    >
      {c.policies.termsText ? (
        <PlainText text={c.policies.termsText} />
      ) : (
        <>
          <p>
            Yeh terms aapke aur <V value={b.legalName} label="registered business name" /> (&quot;Artwala
            Academy&quot;) ke beech &quot;Zero se Realistic Portrait&quot; online course ke liye lagu hoti
            hain. Enroll karke aap in terms ko accept karte ho.
          </p>
          <h2>1. Course</h2>
          <ul>
            <li>
              Recorded classes app mein schedule ke hisaab se unlock hoti hain (Mon–Fri) aur LIVE doubt
              sessions hafte mein 3 baar hote hain; recording milti hai.
            </li>
            <li>
              Access ki duration enrollment ke waqt page pe batayi jaati hai (abhi: 3 months, batch start se).
            </li>
            <li>Pro plan ki seats limited hain; Pro features page pe listed hain.</li>
          </ul>
          <h2>2. Enrollment aur payment</h2>
          <ul>
            <li>Price wahi hai jo checkout pe dikhaya gaya. Payment Razorpay ke through hota hai.</li>
            <li>
              Seat sirf payment verify hone ke baad confirm hota hai. Agar payment ke baad seat available na
              ho, to hum aapse contact karke enrollment ya full refund karenge.
            </li>
            <li>Ek enrollment ek student ke liye hai; account share karna allowed nahi.</li>
          </ul>
          <h2>3. Refunds</h2>
          <p>
            <Link href="/refund-policy">Refund Policy</Link> dekho.
          </p>
          <h2>4. Content ka use</h2>
          <p>
            Saari classes aur material Artwala Academy ki property hain. Recording, download karke share karna
            ya resell karna mana hai.
          </p>
          <h2>5. Conduct</h2>
          <p>
            Community aur live sessions mein respectful behaviour zaroori hai. Misuse pe access bina refund ke
            band kiya ja sakta hai.
          </p>
          <h2>6. Certificate</h2>
          <p>Course complete karne (classes aur assignments) pe app mein certificate milta hai.</p>
          <h2>7. Changes</h2>
          <p>
            Hum schedule ya content mein zaroori badlav kar sakte hain; major badlav ki jaankari
            WhatsApp/email pe denge.
          </p>
          <h2>8. Law</h2>
          <p>
            Yeh terms Indian law ke tahat hain; jurisdiction: <V value={null} label="city for jurisdiction" />
            .
          </p>
          <h2>9. Contact</h2>
          <p>
            {b.supportEmail}
            {b.phone && telHref(b.phone) ? (
              <>
                {' · '}
                <a href={telHref(b.phone)!}>{b.phone}</a>
              </>
            ) : null}{' '}
            · <V value={b.registeredAddress} label="registered address" />
          </p>
        </>
      )}
    </DocPage>
  );
}
