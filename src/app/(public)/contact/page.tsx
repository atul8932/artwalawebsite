import type { Metadata } from 'next';
import { DocPage } from '@/components/shared/DocPage';
import { getSiteContentSafe } from '@/features/content/safe';
import { telHref, whatsappHref } from '@/utils/phone';

export const revalidate = 300;
export const metadata: Metadata = {
  title: 'Contact',
  description: 'Artwala Academy se contact karo — email, WhatsApp aur address.',
  alternates: { canonical: '/contact' },
};

export default async function ContactPage() {
  const c = await getSiteContentSafe();
  const b = c.business;
  const registered = [
    b.legalName,
    b.registeredAddress,
    b.gstin && c.tax.gstRegistered ? `GSTIN: ${b.gstin}` : null,
  ].filter((x): x is string => Boolean(x));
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
      {telHref(b.phone) && (
        <>
          <h2>Phone</h2>
          <p>
            <a href={telHref(b.phone)!}>{b.phone}</a>
          </p>
        </>
      )}
      {whatsappHref(b.whatsappSupport ?? b.phone) && (
        <>
          <h2>WhatsApp</h2>
          <p>
            <a
              href={whatsappHref(b.whatsappSupport ?? b.phone, 'Hi Artwala Academy, mujhe ek sawaal hai.')!}
              target="_blank"
              rel="noopener noreferrer"
            >
              {b.whatsappSupport ?? b.phone} — WhatsApp pe message karo
            </a>
          </p>
        </>
      )}
      {registered.length > 0 && (
        <>
          <h2>Registered business</h2>
          {registered.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </>
      )}
      {(b.grievanceOfficerName || b.grievanceOfficerEmail) && (
        <>
          <h2>Grievance Officer</h2>
          <p>
            {b.grievanceOfficerName}
            {b.grievanceOfficerName && b.grievanceOfficerEmail ? ' · ' : null}
            {b.grievanceOfficerEmail && (
              <a href={`mailto:${b.grievanceOfficerEmail}`}>{b.grievanceOfficerEmail}</a>
            )}
          </p>
        </>
      )}
      <h2>Payment issue?</h2>
      <p>
        Apna Razorpay Payment ID (pay_…) ya Enrollment ID email mein zaroor likho, taaki hum jaldi check kar
        sakein.
      </p>
    </DocPage>
  );
}
