'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from '../client';
import { MediaPicker } from './MediaPicker';
import { MediaPreview } from './MediaPreview';
import { SectionHead } from './SingleSlotsEditor';
import { ACCEPT, uploadMedia } from './upload';
import type { ListInfo } from '@/features/content/media-slots';

type Val = string | number | boolean | null;
type Row = Record<string, Val> & { id?: string };
type Field =
  | {
      name: string;
      label: string;
      type: 'media';
      kind: 'IMAGE' | 'VIDEO';
      aspect: string;
      required?: boolean;
    }
  | {
      name: string;
      label: string;
      type: 'text' | 'textarea' | 'number';
      required?: boolean;
      placeholder?: string;
    }
  | { name: string; label: string; type: 'bool' };

const CONSENT = {
  name: 'consentConfirmed',
  label: 'Student ne website pe dikhane ki permission di hai',
  type: 'bool',
} as const;
const PUBLISH = { name: 'isPublished', label: 'Website pe dikhao (Published)', type: 'bool' } as const;
const ALT = {
  name: 'imageAlt',
  label: 'Image ka description (Google aur blind users ke liye)',
  type: 'text',
  placeholder: 'Jaise: Riya ka pencil portrait',
} as const;

export const LIST_FIELDS: Record<ListInfo['collection'], Field[]> = {
  beforeAfter: [
    {
      name: 'beforeImageUrl',
      label: 'Before — Class 1 ki drawing',
      type: 'media',
      kind: 'IMAGE',
      aspect: '3/4',
      required: true,
    },
    {
      name: 'imageUrl',
      label: 'After — final realistic portrait',
      type: 'media',
      kind: 'IMAGE',
      aspect: '3/4',
      required: true,
    },
    { name: 'studentName', label: 'Student ka naam', type: 'text', required: true },
    { name: 'age', label: 'Umar', type: 'number' },
    { name: 'city', label: 'Shehar', type: 'text' },
    ALT,
    CONSENT,
    PUBLISH,
  ],
  testimonials: [
    {
      name: 'videoUrl',
      label: 'Testimonial video (vertical)',
      type: 'media',
      kind: 'VIDEO',
      aspect: '9/16',
      required: true,
    },
    { name: 'posterUrl', label: 'Cover image (optional)', type: 'media', kind: 'IMAGE', aspect: '9/16' },
    { name: 'studentName', label: 'Student ka naam', type: 'text' },
    {
      name: 'caption',
      label: 'Chhota caption',
      type: 'text',
      placeholder: 'Jaise: 2 mahine mein pehla portrait',
    },
    PUBLISH,
  ],
  masterpieces: [
    {
      name: 'imageUrl',
      label: 'Artwork photo (student artwork ke saath)',
      type: 'media',
      kind: 'IMAGE',
      aspect: '4/5',
      required: true,
    },
    { name: 'studentName', label: 'Student ka naam', type: 'text', required: true },
    { name: 'batchLabel', label: 'Batch', type: 'text', placeholder: 'Jaise: Batch 3' },
    ALT,
    CONSENT,
    PUBLISH,
  ],
  mentors: [
    { name: 'photoUrl', label: 'Mentor photo (kaam karte hue)', type: 'media', kind: 'IMAGE', aspect: '4/3' },
    {
      name: 'photoAlt',
      label: 'Photo ka description',
      type: 'text',
      placeholder: 'Jaise: Harsh portrait bana rahe hain',
    },
    { name: 'name', label: 'Naam', type: 'text', required: true },
    { name: 'degrees', label: 'Degrees / role', type: 'text', placeholder: 'B.F.A. · M.F.A. · CO-FOUNDER' },
    { name: 'bio', label: 'Short bio', type: 'textarea' },
  ],
};

const API_COLLECTION = {
  beforeAfter: 'artworks',
  masterpieces: 'artworks',
  testimonials: 'testimonials',
  mentors: 'mentors',
} as const;

/** Shapes a row into exactly what the server's strict schema accepts. */
function toPayload(c: ListInfo['collection'], r: Row, sortOrder: number) {
  const s = (k: string) =>
    typeof r[k] === 'string' && (r[k] as string).trim() ? (r[k] as string).trim() : null;
  if (c === 'testimonials')
    return {
      studentName: s('studentName'),
      videoUrl: s('videoUrl'),
      posterUrl: s('posterUrl'),
      caption: s('caption'),
      sortOrder,
      isPublished: Boolean(r.isPublished),
    };
  if (c === 'mentors') {
    const name = s('name') ?? '';
    let slug = (
      s('slug') ??
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
    ).slice(0, 40);
    if (slug.length < 2) slug = 'mentor-' + Date.now().toString(36);
    return {
      slug,
      name,
      degrees: s('degrees') ?? '',
      bio: s('bio') ?? '',
      photoUrl: s('photoUrl'),
      photoAlt: s('photoAlt'),
      sortOrder: Math.min(sortOrder, 100),
    };
  }
  return {
    kind: c === 'beforeAfter' ? 'BEFORE_AFTER' : 'MASTERPIECE',
    studentName: s('studentName') ?? '',
    age: r.age === '' || r.age == null ? null : Number(r.age),
    city: s('city'),
    batchLabel: s('batchLabel'),
    imageUrl: s('imageUrl'),
    beforeImageUrl: c === 'beforeAfter' ? s('beforeImageUrl') : null,
    imageAlt: s('imageAlt'),
    consentConfirmed: Boolean(r.consentConfirmed),
    sortOrder,
    isPublished: Boolean(r.isPublished),
  };
}

function titleOf(c: ListInfo['collection'], r: Row, i: number) {
  return (
    (r.studentName as string) || (r.name as string) || `${c === 'testimonials' ? 'Video' : 'Item'} ${i + 1}`
  );
}

type Item = { key: string; row: Row; saved: Row | null; open: boolean; msg: string };

export function ListManager({ info, rows }: { info: ListInfo; rows: Row[] }) {
  const router = useRouter();
  const fields = LIST_FIELDS[info.collection];
  const [items, setItems] = useState<Item[]>(() =>
    rows.map((r) => ({ key: String(r.id), row: r, saved: r, open: false, msg: '' })),
  );
  const update = (key: string, patch: Partial<Item>) =>
    setItems((list) => list.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  const published = items.filter(
    (i) => i.saved && (info.collection === 'mentors' || i.saved.isPublished),
  ).length;

  async function save(it: Item, index: number) {
    for (const f of fields) {
      if ('required' in f && f.required && !String(it.row[f.name] ?? '').trim())
        return update(it.key, { msg: `✗ "${f.label}" zaroori hai` });
    }
    if (fields.some((f) => f.name === 'consentConfirmed') && it.row.isPublished && !it.row.consentConfirmed)
      return update(it.key, { msg: '✗ Publish karne se pehle permission wala box tick karo' });
    update(it.key, { msg: 'Saving…' });
    try {
      const data = toPayload(info.collection, it.row, index);
      const r = await adminFetch<{ id: string }>('/api/admin/content/collections', {
        body: {
          collection: API_COLLECTION[info.collection],
          action: it.row.id ? 'update' : 'create',
          id: it.row.id,
          data,
        },
      });
      const row = { ...it.row, id: r.id };
      update(it.key, { row, saved: row, msg: '✓ Saved' });
      if (!it.row.id) {
        // keep the public order identical to this list after adding a new item
        const ids = items.map((x) => (x.key === it.key ? r.id : x.row.id)).filter(Boolean) as string[];
        if (ids.length > 1)
          await adminFetch('/api/admin/content/collections', {
            body: { action: 'reorder', collection: API_COLLECTION[info.collection], ids },
          });
      }
    } catch (e) {
      update(it.key, { msg: '✗ ' + (e instanceof Error ? e.message : 'failed') });
    }
  }

  async function remove(it: Item) {
    if (it.row.id) {
      if (
        !window.confirm(
          `"${titleOf(info.collection, it.row, 0)}" ko list se hatana hai? (File library mein rahegi)`,
        )
      )
        return;
      try {
        await adminFetch('/api/admin/content/collections', {
          body: { collection: API_COLLECTION[info.collection], action: 'delete', id: it.row.id },
        });
      } catch (e) {
        return update(it.key, { msg: '✗ ' + (e instanceof Error ? e.message : 'failed') });
      }
    }
    setItems((list) => list.filter((x) => x.key !== it.key));
  }

  async function move(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[index], next[j]] = [next[j]!, next[index]!];
    setItems(next);
    const ids = next.map((i) => i.row.id).filter(Boolean) as string[];
    if (ids.length > 1)
      await adminFetch('/api/admin/content/collections', {
        body: { action: 'reorder', collection: API_COLLECTION[info.collection], ids },
      }).catch((e) =>
        update(next[j]!.key, { msg: '✗ Order save nahi hua: ' + (e instanceof Error ? e.message : '') }),
      );
  }

  const blank = (): Row => Object.fromEntries(fields.map((f) => [f.name, f.type === 'bool' ? false : null]));

  return (
    <section className="panel media-section" aria-labelledby={`sec-${info.collection}`}>
      <SectionHead
        id={`sec-${info.collection}`}
        title={info.section}
        where={info.where}
        recommended={info.recommended}
        extra={
          <p className="muted">
            <b>{items.length}</b> items · <b>{published}</b> website pe live · website pe max {info.limit}{' '}
            dikhte hain (upar wale pehle).
            {!items.length && ' Abhi koi nahi — website pe original placeholder boxes dikh rahe hain.'}
          </p>
        }
      />
      <ol className="list-items">
        {items.map((it, i) => {
          const media = fields.filter((f) => f.type === 'media');
          const live = info.collection === 'mentors' || Boolean(it.saved?.isPublished);
          const dirty = JSON.stringify(it.row) !== JSON.stringify(it.saved);
          return (
            <li key={it.key} className="list-item">
              <div className="list-row">
                <span className="list-num">{i + 1}</span>
                <div className="list-thumbs">
                  {media.map((f) => (
                    <MediaPreview
                      key={f.name}
                      url={(it.row[f.name] as string) ?? null}
                      kind={(f as { kind: 'IMAGE' | 'VIDEO' }).kind}
                      aspect={(f as { aspect: string }).aspect}
                    />
                  ))}
                </div>
                <div className="list-title">
                  <b>{titleOf(info.collection, it.row, i)}</b>
                  <span>
                    {!it.saved ? (
                      <span className="badge warn">New — not saved</span>
                    ) : live ? (
                      <span className="badge ok">Live</span>
                    ) : (
                      <span className="badge">Hidden</span>
                    )}{' '}
                    {dirty && it.saved && <span className="badge warn">Unsaved changes</span>}
                  </span>
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn btn-line btn-sm"
                    aria-label="Move up"
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn btn-line btn-sm"
                    aria-label="Move down"
                    onClick={() => move(i, 1)}
                    disabled={i === items.length - 1}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="btn btn-line btn-sm"
                    onClick={() => update(it.key, { open: !it.open })}
                    aria-expanded={it.open}
                  >
                    {it.open ? 'Close' : 'Edit'}
                  </button>
                </div>
              </div>
              {it.open && (
                <div className="list-edit">
                  <div className="mp-grid">
                    {media.map((f) => (
                      <MediaPicker
                        key={f.name}
                        label={f.label}
                        kind={(f as { kind: 'IMAGE' | 'VIDEO' }).kind}
                        aspect={(f as { aspect: string }).aspect}
                        value={(it.row[f.name] as string) ?? null}
                        alt={(it.row.imageAlt as string) ?? undefined}
                        onChange={(url) => update(it.key, { row: { ...it.row, [f.name]: url } })}
                      />
                    ))}
                  </div>
                  <div className="form-grid" style={{ marginTop: 12 }}>
                    {fields
                      .filter((f) => f.type !== 'media')
                      .map((f) =>
                        f.type === 'bool' ? (
                          <label key={f.name}>
                            <span>
                              <input
                                type="checkbox"
                                checked={Boolean(it.row[f.name])}
                                onChange={(e) =>
                                  update(it.key, { row: { ...it.row, [f.name]: e.target.checked } })
                                }
                              />{' '}
                              {f.label}
                            </span>
                          </label>
                        ) : (
                          <label key={f.name}>
                            {f.label}
                            {'required' in f && f.required ? ' *' : ''}
                            {f.type === 'textarea' ? (
                              <textarea
                                value={String(it.row[f.name] ?? '')}
                                onChange={(e) =>
                                  update(it.key, { row: { ...it.row, [f.name]: e.target.value } })
                                }
                              />
                            ) : (
                              <input
                                type={f.type === 'number' ? 'number' : 'text'}
                                placeholder={'placeholder' in f ? f.placeholder : undefined}
                                value={it.row[f.name] == null ? '' : String(it.row[f.name])}
                                onChange={(e) =>
                                  update(it.key, { row: { ...it.row, [f.name]: e.target.value } })
                                }
                              />
                            )}
                          </label>
                        ),
                      )}
                  </div>
                  <p className="row-actions" style={{ marginTop: 10 }}>
                    <button type="button" className="btn btn-main btn-sm" onClick={() => save(it, i)}>
                      Save
                    </button>
                    <button type="button" className="btn btn-line btn-sm" onClick={() => remove(it)}>
                      Delete
                    </button>
                    <span className="muted">{it.msg}</span>
                  </p>
                </div>
              )}
              {!it.open && it.msg && <p className="muted">{it.msg}</p>}
            </li>
          );
        })}
      </ol>
      <div className="row-actions">
        <button
          type="button"
          className="btn btn-main btn-sm"
          onClick={() => {
            const key = 'new-' + Math.random().toString(36).slice(2);
            setItems((l) => [...l, { key, row: blank(), saved: null, open: true, msg: '' }]);
          }}
        >
          + Add more
        </button>
        {info.collection === 'masterpieces' && (
          <BulkArtworkUpload kind="MASTERPIECE" onDone={() => router.refresh()} />
        )}
      </div>
    </section>
  );
}

/** Select many photos at once → each becomes its own masterpiece card. */
function BulkArtworkUpload({ kind, onDone }: { kind: 'MASTERPIECE'; onDone: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<{ file: File; name: string }[]>([]);
  const [batch, setBatch] = useState('');
  const [consent, setConsent] = useState(false);
  const [publish, setPublish] = useState(false);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-line btn-sm" onClick={() => ref.current?.click()}>
        📚 Ek saath kai photos upload karo
      </button>
      <input
        ref={ref}
        type="file"
        multiple
        hidden
        accept={ACCEPT.IMAGE}
        onChange={(e) => {
          const list = [...(e.target.files ?? [])].slice(0, 40);
          e.target.value = '';
          setFiles(
            list.map((file) => ({
              file,
              name: file.name
                .replace(/\.[^.]+$/, '')
                .replace(/[_-]+/g, ' ')
                .slice(0, 80),
            })),
          );
          setStatus('');
        }}
      />
      {files.length > 0 && (
        <div className="bulk-panel" role="region" aria-label="Bulk upload">
          <h3>{files.length} photos selected</h3>
          <p className="muted">Har photo ke neeche student ka naam check karo (file name se bhara hai).</p>
          <ol className="bulk-list">
            {files.map((f, i) => (
              <li key={i}>
                <span className="muted">{f.file.name}</span>
                <input
                  value={f.name}
                  aria-label={`Student name for ${f.file.name}`}
                  onChange={(e) =>
                    setFiles((l) => l.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))
                  }
                />
              </li>
            ))}
          </ol>
          <div className="form-grid">
            <label>
              Batch (sab ke liye)
              <input value={batch} onChange={(e) => setBatch(e.target.value)} placeholder="Jaise: Batch 3" />
            </label>
            <label>
              <span>
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> In
                sab students ne permission di hai
              </span>
            </label>
            <label>
              <span>
                <input
                  type="checkbox"
                  checked={publish}
                  disabled={!consent}
                  onChange={(e) => setPublish(e.target.checked)}
                />{' '}
                Turant website pe dikhao
              </span>
            </label>
          </div>
          <p className="row-actions">
            <button
              type="button"
              className="btn btn-main btn-sm"
              disabled={busy || files.some((f) => !f.name.trim())}
              onClick={async () => {
                setBusy(true);
                const urls: { url: string; name: string }[] = [];
                try {
                  for (const [i, f] of files.entries()) {
                    setStatus(`Uploading ${i + 1}/${files.length}…`);
                    const a = await uploadMedia(f.file, 'IMAGE', { alt: `${f.name} ka artwork` });
                    urls.push({ url: a.url, name: f.name.trim() });
                  }
                  setStatus('Saving…');
                  await adminFetch('/api/admin/content/collections', {
                    body: {
                      action: 'bulkCreate',
                      collection: 'artworks',
                      items: urls.map((u) => ({
                        kind,
                        studentName: u.name,
                        age: null,
                        city: null,
                        batchLabel: batch.trim() || null,
                        imageUrl: u.url,
                        beforeImageUrl: null,
                        imageAlt: `${u.name} ka artwork`,
                        consentConfirmed: consent,
                        sortOrder: 0,
                        isPublished: consent && publish,
                      })),
                    },
                  });
                  setStatus(`✓ ${urls.length} photos add ho gayi`);
                  setFiles([]);
                  onDone();
                } catch (e) {
                  setStatus(
                    `✗ ${e instanceof Error ? e.message : 'failed'}${urls.length ? ` (${urls.length} files library mein upload ho chuki hain)` : ''}`,
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              Upload all
            </button>
            <button
              type="button"
              className="btn btn-line btn-sm"
              disabled={busy}
              onClick={() => setFiles([])}
            >
              Cancel
            </button>
            <span className="muted">{status}</span>
          </p>
        </div>
      )}
      {!files.length && status && <span className="muted">{status}</span>}
    </>
  );
}
