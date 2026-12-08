import type { Metadata } from 'next';
import { Logo } from '@/components/landing/Logo';

export const metadata: Metadata = { title: 'Offline', robots: { index: false } };
export const dynamic = 'force-static';

export default function OfflinePage() {
  return (
    <main className="doc" id="top">
      <div className="in">
        <Logo label="Artwala Academy" href="/" />
        <h1 style={{ marginTop: 20 }}>Aap offline ho 📶</h1>
        <p>
          Internet connection wapas aate hi page reload karo. Payment ya enrollment sirf online hi ho sakta
          hai.
        </p>
      </div>
    </main>
  );
}
