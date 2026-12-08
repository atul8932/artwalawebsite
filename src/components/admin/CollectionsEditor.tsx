'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from './client';

type Row = Record<string, unknown> & { id: string };
type Collection = 'testimonials' | 'artworks' | 'mentors';

const FIELDS: Record<
  Collection,
  {
    name: string;
    type: 'text' | 'number' | 'bool' | 'url' | 'select';
    options?: string[];
    upload?: 'image' | 'video';
  }[]
> = {
  testimonials: [
    { name: 'studentName', type: 'text' },
    { name: 'videoUrl', type: 'url', upload: 'video' },
    { name: 'posterUrl', type: 'url', upload: 'image' },
    { name: 'caption', type: 'text' },
    { name: 'sortOrder', type: 'number' },
    { name: 'isPublished', type: 'bool' },
  ],
  artworks: [
    { name: 'kind', type: 'select', options: ['MASTERPIECE', 'BEFORE_AFTER'] },
    { name: 'studentName', type: 'text' },
    { name: 'age', type: 'number' },
    { name: 'city', type: 'text' },
    { name: 'batchLabel', type: 'text' },
    { name: 'imageUrl', type: 'url', upload: 'image' },
    { name: 'beforeImageUrl', type: 'url', upload: 'image' },
    { name: 'imageAlt', type: 'text' },
    { name: 'consentConfirmed', type: 'bool' },
    { name: 'sortOrder', type: 'number' },
    { name: 'isPublished', type: 'bool' },
  ],
  mentors: [
    { name: 'slug', type: 'text' },
    { name: 'name', type: 'text' },
    { name: 'degrees', type: 'text' },
    { name: 'bio', type: 'text' },
    { name: 'photoUrl', type: 'url', upload: 'image' },
    { name: 'photoAlt', type: 'text' },
    { name: 'sortOrder', type: 'number' },
  ],
};

async function upload(kind: 'image' | 'video', file: File): Promise<string> {
  const s = await adminFetch<{
    uploadUrl: string;
    fields: Record<string, string | number>;
    maxBytes: number;
  }>('/api/admin/uploads/sign', { body: { kind } });
  if (file.size > s.maxBytes)
    throw new Error(`File too large (max ${Math.round(s.maxBytes / 1024 / 1024)} MB)`);
  const fd = new FormData();
  Object.entries(s.fields).forEach(([k, v]) => fd.append(k, String(v)));
  fd.append('file', file);
  const res = await fetch(s.uploadUrl, { method: 'POST', body: fd });
  const j = (await res.json()) as { secure_url?: string; error?: { message: string } };
  if (!res.ok || !j.secure_url) throw new Error(j.error?.message ?? 'Upload failed');
  return j.secure_url;
}

function Editor({
  collection,
  row,
  uploadsEnabled,
  onDone,
}: {
  collection: Collection;
  row?: Row;
  uploadsEnabled: boolean;
  onDone: () => void;
}) {
  const blank = Object.fromEntries(
    FIELDS[collection].map((f) => [
      f.name,
      f.type === 'bool' ? false : f.type === 'number' ? 0 : f.type === 'select' ? f.options![0] : null,
    ]),
  );
  const [v, setV] = useState<Record<string, unknown>>(row ?? blank);
  const [msg, setMsg] = useState('');
  return (
    <form
      className="form-grid"
      onSubmit={async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(
          FIELDS[collection].map((f) => [f.name, v[f.name] === '' ? null : v[f.name]]),
        );
        try {
          await adminFetch('/api/admin/content/collections', {
            body: { collection, action: row ? 'update' : 'create', id: row?.id, data },
          });
          setMsg('✓ Saved');
          onDone();
        } catch (err) {
          setMsg('✗ ' + (err instanceof Error ? err.message : 'failed'));
        }
      }}
    >
      {FIELDS[collection].map((f) => (
        <label key={f.name}>
          {f.type === 'bool' ? (
            <span>
              <input
                type="checkbox"
                checked={Boolean(v[f.name])}
                onChange={(e) => setV({ ...v, [f.name]: e.target.checked })}
              />{' '}
              {f.name}
            </span>
          ) : (
            <>
              {f.name}
              {f.type === 'select' ? (
                <select value={String(v[f.name])} onChange={(e) => setV({ ...v, [f.name]: e.target.value })}>
                  {f.options!.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : (
                <input
                  type={f.type === 'number' ? 'number' : f.type === 'url' ? 'url' : 'text'}
                  value={v[f.name] == null ? '' : String(v[f.name])}
                  onChange={(e) =>
                    setV({
                      ...v,
                      [f.name]:
                        f.type === 'number'
                          ? e.target.value === ''
                            ? null
                            : Number(e.target.value)
                          : e.target.value,
                    })
                  }
                />
              )}
              {f.upload && uploadsEnabled && (
                <input
                  type="file"
                  accept={
                    f.upload === 'image'
                      ? 'image/jpeg,image/png,image/webp,image/avif'
                      : 'video/mp4,video/quicktime,video/webm'
                  }
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setMsg('Uploading…');
                    try {
                      setV((prev) => ({ ...prev, [f.name]: '' }));
                      const url = await upload(f.upload!, file);
                      setV((prev) => ({ ...prev, [f.name]: url }));
                      setMsg('✓ Uploaded');
                    } catch (err) {
                      setMsg('✗ ' + (err instanceof Error ? err.message : 'upload failed'));
                    }
                  }}
                />
              )}
            </>
          )}
        </label>
      ))}
      <div style={{ gridColumn: '1/-1' }}>
        <button className="btn btn-main btn-sm" type="submit">
          {row ? 'Save' : 'Add'}
        </button>{' '}
        <span className="muted">{msg}</span>
      </div>
    </form>
  );
}

export function CollectionsEditor({
  testimonials,
  artworks,
  mentors,
  uploadsEnabled,
}: {
  testimonials: Row[];
  artworks: Row[];
  mentors: Row[];
  uploadsEnabled: boolean;
}) {
  const router = useRouter();
  const data: Record<Collection, Row[]> = { testimonials, artworks, mentors };
  const titles: Record<Collection, string> = {
    testimonials: 'Video testimonials',
    artworks: 'Student artworks (before/after + masterpieces)',
    mentors: 'Mentors',
  };
  return (
    <>
      {(Object.keys(data) as Collection[]).map((c) => (
        <details className="panel" key={c}>
          <summary>
            {titles[c]} ({data[c].length})
          </summary>
          {!uploadsEnabled && (
            <p className="muted">Cloudinary is not configured — paste hosted https:// URLs.</p>
          )}
          {data[c].map((row) => (
            <details key={row.id} style={{ borderBottom: '1px solid var(--line)', padding: '6px 0' }}>
              <summary className="muted">
                {String(row.studentName ?? row.name ?? row.videoUrl ?? row.id)}
              </summary>
              <Editor
                collection={c}
                row={row}
                uploadsEnabled={uploadsEnabled}
                onDone={() => router.refresh()}
              />
              <button
                type="button"
                className="btn btn-line btn-sm"
                onClick={async () => {
                  if (!window.confirm('Delete this item?')) return;
                  await adminFetch('/api/admin/content/collections', {
                    body: { collection: c, action: 'delete', id: row.id },
                  });
                  router.refresh();
                }}
              >
                Delete
              </button>
            </details>
          ))}
          <h3 style={{ fontSize: 16, margin: '14px 0 8px' }}>Add new</h3>
          <Editor collection={c} uploadsEnabled={uploadsEnabled} onDone={() => router.refresh()} />
        </details>
      ))}
    </>
  );
}
