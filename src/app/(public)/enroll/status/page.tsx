import type { Metadata } from 'next';
import { Logo } from '@/components/landing/Logo';
import { StatusChecker } from './StatusChecker';

export const metadata: Metadata = { title: 'Payment status', robots: { index: false, follow: false } };

/** Payment recovery: the checkout token lives in the URL fragment (#…), which browsers never send to servers. */
export default function EnrollStatusPage() {
  return (
    <>
      <nav aria-label="Main">
        <div className="in">
          <Logo label="Artwala Academy home" href="/" />
        </div>
      </nav>
      <main className="doc" id="top">
        <div className="in">
          <h1>Payment status</h1>
          <StatusChecker />
        </div>
      </main>
    </>
  );
}
