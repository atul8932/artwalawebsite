import Link from 'next/link';
import { requireAdminPage } from '@/lib/auth/session';
import { listMedia } from '@/features/media/service';
import { LibraryGrid } from '@/components/admin/media/LibraryGrid';

export const metadata = { title: 'Media library' };

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; page?: string }>;
}) {
  await requireAdminPage('content:manage');
  const sp = await searchParams;
  const kind = sp.kind === 'IMAGE' || sp.kind === 'VIDEO' ? sp.kind : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const r = await listMedia({ kind, page, pageSize: 60 });
  return (
    <>
      <h1>Media library</h1>
      <p className="muted">
        Saari uploaded photos aur videos. &quot;Used in&quot; batata hai file website pe kahan lagi hai — jo
        file use mein hai use delete nahi kar sakte. <Link href="/admin/media">← Section-wise editor</Link>
      </p>
      <div className="row-actions">
        <Link className={'btn btn-sm ' + (!kind ? 'btn-main' : 'btn-line')} href="/admin/media/library">
          All ({kind ? '…' : r.total})
        </Link>
        <Link
          className={'btn btn-sm ' + (kind === 'IMAGE' ? 'btn-main' : 'btn-line')}
          href="/admin/media/library?kind=IMAGE"
        >
          Images
        </Link>
        <Link
          className={'btn btn-sm ' + (kind === 'VIDEO' ? 'btn-main' : 'btn-line')}
          href="/admin/media/library?kind=VIDEO"
        >
          Videos
        </Link>
      </div>
      <LibraryGrid key={r.rows.map((x) => x.id).join()} initial={JSON.parse(JSON.stringify(r.rows))} />
      <div className="pager muted">
        {page > 1 && (
          <Link
            href={`/admin/media/library?${new URLSearchParams({ ...(kind ? { kind } : {}), page: String(page - 1) })}`}
          >
            ← Prev
          </Link>
        )}
        <span>
          Page {page} / {Math.max(1, Math.ceil(r.total / r.pageSize))} · {r.total} files
        </span>
        {page * r.pageSize < r.total && (
          <Link
            href={`/admin/media/library?${new URLSearchParams({ ...(kind ? { kind } : {}), page: String(page + 1) })}`}
          >
            Next →
          </Link>
        )}
      </div>
    </>
  );
}
