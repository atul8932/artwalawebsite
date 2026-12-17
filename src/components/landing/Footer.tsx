import Link from 'next/link';
import { Logo } from './Logo';
import type { SiteContent } from '@/features/content/schema';
import { telHref, whatsappHref } from '@/utils/phone';

/**
 * Business details come from /admin/content. Missing items are flagged in amber outside production
 * (as in the prototype) and omitted in production — never invented.
 */
export function Footer({
  content,
  showPlaceholders,
  logoHref = '#top',
}: {
  content: SiteContent;
  showPlaceholders: boolean;
  logoHref?: string;
}) {
  const b = content.business;
  const waNumber = b.whatsappSupport ?? b.phone;
  const known = [
    b.gstin && content.tax.gstRegistered ? `GSTIN: ${b.gstin}` : null,
    b.registeredAddress ? `Registered address: ${b.registeredAddress}` : null,
  ].filter(Boolean);
  const missing = [
    !b.gstin ? 'GSTIN: [add]' : null,
    !b.registeredAddress ? 'Registered address: [add]' : null,
    !b.phone ? 'Phone: [add]' : null,
  ].filter(Boolean);
  return (
    <footer>
      <div className="in">
        <Logo label={b.brandName} wordColor="#fff" href={logoHref} />
        <p>
          {b.brandName} · Co-founded by {b.founders}
        </p>
        <p>
          Email: <a href={`mailto:${b.supportEmail}`}>{b.supportEmail}</a>
          {b.phone && telHref(b.phone) ? (
            <>
              {' · '}Phone: <a href={telHref(b.phone)!}>{b.phone}</a>
            </>
          ) : null}
          {waNumber && whatsappHref(waNumber) ? (
            <>
              {' · '}WhatsApp:{' '}
              <a href={whatsappHref(waNumber)!} target="_blank" rel="noopener noreferrer">
                {waNumber}
              </a>
            </>
          ) : null}
          {known.length ? ' · ' + known.join(' · ') : ''}
          {showPlaceholders && missing.length ? (
            <>
              {' · '}
              <span className="todo">{missing.join(' · ')}</span>
            </>
          ) : null}
        </p>
        <div className="links">
          <Link href="/refund-policy">Refund Policy</Link>
          <Link href="/privacy-policy">Privacy Policy</Link>
          <Link href="/terms-and-conditions">Terms</Link>
          <Link href="/contact">Contact</Link>
        </div>
        <p>
          © {new Date().getFullYear()} {b.brandName}
        </p>
      </div>
    </footer>
  );
}
