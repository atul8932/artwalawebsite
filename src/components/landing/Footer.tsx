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
  const tel = telHref(b.phone);
  const wa = whatsappHref(waNumber);
  const legal = [
    b.legalName ? b.legalName : null,
    b.registeredAddress ? `Registered address: ${b.registeredAddress}` : null,
    b.gstin && content.tax.gstRegistered ? `GSTIN: ${b.gstin}` : null,
  ].filter(Boolean) as string[];
  const missing = [
    !b.gstin ? 'GSTIN: [add]' : null,
    !b.registeredAddress ? 'Registered address: [add]' : null,
    !b.phone ? 'Phone: [add]' : null,
  ].filter(Boolean) as string[];
  return (
    <footer>
      <div className="in foot-grid">
        <div className="foot-brand">
          <Logo label={b.brandName} wordColor="#fff" href={logoHref} />
          <p>
            {b.brandName} · Co-founded by {b.founders}
          </p>
        </div>
        <div>
          <h4>Contact</h4>
          <ul>
            <li>
              <span className="k">Email</span>
              <a href={`mailto:${b.supportEmail}`}>{b.supportEmail}</a>
            </li>
            {tel && (
              <li>
                <span className="k">Phone</span>
                <a href={tel}>{b.phone}</a>
              </li>
            )}
            {wa && (
              <li>
                <span className="k">WhatsApp</span>
                <a href={wa} target="_blank" rel="noopener noreferrer">
                  {waNumber}
                </a>
              </li>
            )}
          </ul>
        </div>
        <div>
          <h4>Help &amp; policies</h4>
          <ul>
            <li>
              <Link href="/contact">Contact us</Link>
            </li>
            <li>
              <Link href="/refund-policy">Refund Policy</Link>
            </li>
            <li>
              <Link href="/privacy-policy">Privacy Policy</Link>
            </li>
            <li>
              <Link href="/terms-and-conditions">Terms &amp; Conditions</Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="in foot-legal">
        {legal.length > 0 && <span>{legal.join(' · ')}</span>}
        {showPlaceholders && missing.length > 0 && <span className="todo">{missing.join(' · ')}</span>}
        <span className="copy">
          © {new Date().getFullYear()} {b.brandName}. All rights reserved.
        </span>
      </div>
    </footer>
  );
}
