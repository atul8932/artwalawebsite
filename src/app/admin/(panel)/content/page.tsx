import Link from 'next/link';
import { requireAdminPage } from '@/lib/auth/session';
import { loadSiteContentFresh } from '@/features/content/service';
import { ContentEditor } from '@/components/admin/ContentEditor';

export const metadata = { title: 'Content' };

export default async function ContentPage() {
  await requireAdminPage('content:manage');
  const content = await loadSiteContentFresh();
  return (
    <>
      <h1>Content</h1>
      <p className="notice">
        Changes go live within a minute — no code change or redeploy needed. Keep every number true
        (followers, students taught, ratings).
      </p>
      <p className="notice">
        🖼️ Saari photos, videos, testimonials, student artworks aur mentors ab{' '}
        <Link href="/admin/media">
          <b>Photos &amp; videos</b>
        </Link>{' '}
        page pe hain — section-wise, &quot;website pe kahan dikhta hai&quot; ke saath, aur &quot;+ Add
        more&quot; button ke saath.
      </p>
      <ContentEditor initial={content} />
    </>
  );
}
