'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from '../client';
import { MediaPreview } from './MediaPreview';
import { prettyBytes, uploadMedia } from './upload';
import type { MediaAssetDTO } from './types';

export function LibraryGrid({ initial }: { initial: MediaAssetDTO[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [status, setStatus] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  const patch = (id: string, p: Partial<MediaAssetDTO & { msg: string }>) =>
    setRows((l) => l.map((r) => (r.id === id ? { ...r, ...p } : r)));
  return (
    <>
      <div className="row-actions">
        <button type="button" className="btn btn-main btn-sm" onClick={() => ref.current?.click()}>
          ⬆ Files upload karo (ek ya zyada)
        </button>
        <span className="muted">{status}</span>
        <input
          ref={ref}
          type="file"
          multiple
          hidden
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/quicktime,video/webm"
          onChange={async (e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = '';
            let done = 0;
            const errors: string[] = [];
            for (const f of files) {
              setStatus(`Uploading ${done + 1}/${files.length}: ${f.name}`);
              try {
                await uploadMedia(f, f.type.startsWith('video/') ? 'VIDEO' : 'IMAGE');
              } catch (err) {
                errors.push(`${f.name}: ${err instanceof Error ? err.message : 'failed'}`);
              }
              done++;
            }
            setStatus(errors.length ? `✗ ${errors.join(' · ')}` : `✓ ${done} file(s) uploaded`);
            router.refresh();
          }}
        />
      </div>
      {!rows.length && (
        <p className="muted">
          Koi file nahi. Upload karo, ya Photos & videos page se seedha slot mein upload karo.
        </p>
      )}
      <div className="lib-grid lib-grid-lg">
        {rows.map((a) => {
          const used = a.usedIn ?? [];
          return (
            <div key={a.id} className="lib-item lib-card">
              <MediaPreview url={a.url} kind={a.kind} aspect="4/3" alt={a.alt ?? ''} />
              <span className="lib-name" title={a.originalName}>
                {a.originalName}
              </span>
              <span className="muted">
                {a.kind === 'VIDEO' ? 'Video' : 'Image'} · {prettyBytes(a.bytes)}
                {a.width ? ` · ${a.width}×${a.height}` : ''} ·{' '}
                {new Date(a.createdAt).toLocaleDateString('en-IN')}
              </span>
              <div className="lib-used">
                {used.length ? (
                  <>
                    <b>Used in:</b>
                    <ul>
                      {used.map((u, i) => (
                        <li key={i}>
                          {u.label} <span className="muted">({u.section})</span>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <span className="badge">Not used on website</span>
                )}
              </div>
              {a.kind === 'IMAGE' && (
                <label className="muted">
                  Description (alt text)
                  <input
                    defaultValue={a.alt ?? ''}
                    maxLength={200}
                    onBlur={async (e) => {
                      if ((e.target.value || null) === a.alt) return;
                      try {
                        await adminFetch(`/api/admin/media/${a.id}`, {
                          method: 'PATCH',
                          body: { alt: e.target.value || null },
                        });
                        patch(a.id, { alt: e.target.value || null });
                        setStatus('✓ Description saved');
                      } catch (err) {
                        setStatus('✗ ' + (err instanceof Error ? err.message : 'failed'));
                      }
                    }}
                  />
                </label>
              )}
              <div className="row-actions">
                <button
                  type="button"
                  className="btn btn-line btn-sm"
                  onClick={() => {
                    void navigator.clipboard?.writeText(
                      a.url.startsWith('/') ? location.origin + a.url : a.url,
                    );
                    setStatus('✓ Link copied');
                  }}
                >
                  Copy link
                </button>
                <a className="btn btn-line btn-sm" href={a.url} target="_blank" rel="noopener noreferrer">
                  Open
                </a>
                <button
                  type="button"
                  className="btn btn-line btn-sm"
                  disabled={used.length > 0}
                  title={used.length ? 'Pehle website se hatao' : 'Delete file'}
                  onClick={async () => {
                    if (!window.confirm(`"${a.originalName}" permanently delete karna hai?`)) return;
                    try {
                      await adminFetch(`/api/admin/media/${a.id}`, { method: 'DELETE' });
                      setRows((l) => l.filter((r) => r.id !== a.id));
                      setStatus('✓ Deleted');
                    } catch (err) {
                      setStatus('✗ ' + (err instanceof Error ? err.message : 'failed'));
                    }
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
