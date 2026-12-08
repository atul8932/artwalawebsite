import Link from 'next/link';
import { Logo } from '@/components/landing/Logo';

export default function NotFound() {
  return (
    <main className="doc" id="top">
      <div className="in">
        <Logo label="Artwala Academy home" href="/" />
        <h1 style={{ marginTop: 20 }}>Yeh page nahi mila (404)</h1>
        <p>Link galat ho sakta hai ya page hata diya gaya hai.</p>
        <p>
          <Link className="btn btn-main" href="/">
            Home pe jao →
          </Link>
        </p>
      </div>
    </main>
  );
}
