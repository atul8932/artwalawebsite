import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/landing/Logo';
import { Footer } from '@/components/landing/Footer';
import { JsonLd, breadcrumbLd } from './JsonLd';
import type { SiteContent } from '@/features/content/schema';
import { showPlaceholders, siteUrl } from '@/config/site';

/** Layout for policy/info pages — same branding (nav, footer, type) as the landing page. */
export function DocPage({
  title,
  path,
  content,
  children,
  template,
}: {
  title: string;
  path: string;
  content: SiteContent;
  children: ReactNode;
  template?: boolean;
}) {
  return (
    <>
      <nav className="simple-nav" aria-label="Main">
        <div className="in">
          <Logo label="Artwala Academy home" href="/" />
          <Link className="btn btn-main" href="/#pricing">
            Join Now
          </Link>
        </div>
      </nav>
      <main className="doc" id="top">
        <div className="in">
          <h1>{title}</h1>
          <p className="meta">Last updated: {content.policies.lastUpdated}</p>
          {template && !content.policies.legallyReviewed && (
            <p className="note" role="note">
              ⚠️ Template language — not yet legally reviewed. The business owner must have this reviewed by a
              lawyer/CA and then mark &quot;Policies legally reviewed&quot; in the admin panel.
            </p>
          )}
          {children}
        </div>
      </main>
      <Footer content={content} showPlaceholders={showPlaceholders()} logoHref="/" />
      <JsonLd data={breadcrumbLd(siteUrl(), title, path)} />
    </>
  );
}

/** Renders a configured value, or a clearly flagged placeholder (never an invented value). */
export function V({ value, label }: { value: string | null | undefined; label: string }) {
  if (value) return <>{value}</>;
  if (!showPlaceholders()) return null; // never show "[add in /admin/content]" to the public in production
  return <span className="placeholder">[{label} — add in /admin/content]</span>;
}

/** Admin-supplied policy text (plain text; blank line = new paragraph). */
export function PlainText({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n{2,}/).map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </>
  );
}
