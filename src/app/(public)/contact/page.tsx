import type { Metadata } from 'next';
import { DocPage, V } from '@/components/shared/DocPage';
import { getSiteContentSafe } from '@/features/content/safe';

export const revalidate = 300;
export const metadata: Metadata = {
  title: 'Contact',
  description: 'Artwala Academy se contact karo — email, WhatsApp aur address.',
  alternates: { canonical: '/contact' },
};

export default async function ContactPage() {
  const c = await getSiteContentSafe();
  const b = c.business;
  return (
    <DocPage title="Contact us" path="/contact" content={c}>
      <p>
        Course, payment ya enrollment ke baare mein koi bhi sawaal ho to humein likho — hum 1–2 working days
        mein reply karte hain.
      </p>
      <h2>Email</h2>
      <p>
        <a href={`mailto:${b.supportEmail}`}>{b.supportEmail}</a>
      </p>
      <h2>Phone / WhatsApp</h2>
      <p>
        <V value={b.whatsappSupport ?? b.phone} label="support phone" />
      </p>
      <h2>Registered business</h2>
      <p>
        <V value={b.legalName} label="registered business name" />
        <br />
        <V value={b.registeredAddress} label="registered address" />
        {b.gstin && c.tax.gstRegistered ? (
          <>
            <br />
            GSTIN: {b.gstin}
          </>
        ) : null}
      </p>
      <h2>Grievance Officer</h2>
      <p>
        <V value={b.grievanceOfficerName} label="name" /> ·{' '}
        <V value={b.grievanceOfficerEmail} label="email" />
      </p>
      <h2>Payment issue?</h2>
      <p>
        Apna Razorpay Payment ID (pay_…) ya Enrollment ID email mein zaroor likho, taaki hum jaldi check kar
        sakein.
      </p>
    </DocPage>
  );
}
