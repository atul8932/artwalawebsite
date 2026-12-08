import Link from 'next/link';
import { requireAdminPage } from '@/lib/auth/session';
import { db } from '@/lib/database/prisma';
import { loadSiteContentFresh } from '@/features/content/service';
import { LIST_SECTIONS, SINGLE_SLOT_GROUPS } from '@/features/content/media-slots';
import { SingleSlotsEditor } from '@/components/admin/media/SingleSlotsEditor';
import { ListManager } from '@/components/admin/media/ListManager';
import { storageProvider } from '@/lib/media/storage';

export const metadata = { title: 'Photos & videos' };

const plain = <T,>(v: T) => JSON.parse(JSON.stringify(v)) as T;

/** All photos and videos on the public site, organised in the order the sections appear on the page. */
export default async function MediaPage() {
  await requireAdminPage('content:manage');
  const [content, testimonials, artworks, mentors] = await Promise.all([
    loadSiteContentFresh(),
    db().testimonial.findMany({ orderBy: { sortOrder: 'asc' } }),
    db().studentArtwork.findMany({ orderBy: { sortOrder: 'asc' } }),
    db().mentor.findMany({ orderBy: { sortOrder: 'asc' } }),
  ]);
  const rows = {
    beforeAfter: artworks.filter((a) => a.kind === 'BEFORE_AFTER'),
    masterpieces: artworks.filter((a) => a.kind === 'MASTERPIECE'),
    testimonials,
    mentors,
  };
  const provider = storageProvider();
  const signature = (list: { id: string; updatedAt: Date }[]) =>
    list.map((r) => r.id + r.updatedAt.getTime()).join('|');
  const byOrder = [
    { kind: 'single' as const, order: 1, group: SINGLE_SLOT_GROUPS[0]! },
    { kind: 'list' as const, order: 2, info: LIST_SECTIONS[0]! },
    { kind: 'single' as const, order: 3, group: SINGLE_SLOT_GROUPS[1]! },
    { kind: 'list' as const, order: 4, info: LIST_SECTIONS[1]! },
    { kind: 'list' as const, order: 5, info: LIST_SECTIONS[2]! },
    { kind: 'single' as const, order: 7, group: SINGLE_SLOT_GROUPS[2]! },
    { kind: 'list' as const, order: 8, info: LIST_SECTIONS[3]! },
  ];
  return (
    <>
      <h1>Photos & videos</h1>
      <p className="notice">
        Website ki har photo aur video yahan hai — usi order mein jaise page pe dikhti hai. Har section mein
        likha hai ki woh website pe <b>kahan</b> dikhta hai. Changes save karte hi ~1 minute mein live ho
        jaate hain. Student ka kaam sirf unki permission ke baad publish karo.
      </p>
      <p className="muted">
        Storage:{' '}
        <b>
          {provider === 'local'
            ? 'is computer pe (storage/uploads folder)'
            : provider === 'cloudinary'
              ? 'Cloudinary'
              : 'not configured'}
        </b>{' '}
        · <Link href="/admin/media/library">📁 Saari uploaded files (library) dekho</Link>
      </p>
      {provider === 'none' && (
        <p className="notice">
          Uploads ke liye Cloudinary settings chahiye (Vercel pe local disk temporary hota hai). Tab tak
          YouTube/https links paste kar sakte ho.
        </p>
      )}
      <nav className="media-toc" aria-label="Sections">
        {byOrder.map((b) => (
          <a key={b.order} href={`#sec-${b.kind === 'single' ? b.group.id : b.info.collection}`}>
            {b.kind === 'single' ? b.group.section : b.info.section}
          </a>
        ))}
      </nav>
      {byOrder.map((b) =>
        b.kind === 'single' ? (
          <SingleSlotsEditor key={b.group.id} group={b.group} initial={content.media} />
        ) : (
          <ListManager
            key={b.info.collection + signature(rows[b.info.collection])}
            info={b.info}
            rows={plain(rows[b.info.collection]) as never}
          />
        ),
      )}
    </>
  );
}
