import type { Metadata } from 'next';
import { Logo } from '@/components/landing/Logo';
import { getSiteContentSafe } from '@/features/content/safe';
import { whatsappHref } from '@/utils/phone';

export const metadata: Metadata = {
  title: 'Back soon',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

/** Served (with HTTP 503) for every public page while MAINTENANCE_MODE=true — see src/proxy.ts. */
export default async function MaintenancePage() {
  const c = await getSiteContentSafe();
  const wa = whatsappHref(c.business.whatsappSupport ?? c.business.phone);
  return (
    <main className="doc" id="top">
      <div className="in">
        <Logo label="Artwala Academy" href="/maintenance" />
        <h1 style={{ marginTop: 20 }}>Hum thodi der mein wapas aate hain 🛠️</h1>
        <p>
          Website pe abhi zaroori maintenance chal raha hai. Kuch der baad dobara try karo. Agar aapne payment
          kiya tha to woh safe hai — confirmation WhatsApp pe aayega.
        </p>
        {wa && (
          <p>
            <a className="btn btn-main" href={wa} target="_blank" rel="noopener noreferrer">
              WhatsApp pe contact karo
            </a>
          </p>
        )}
      </div>
    </main>
  );
}
