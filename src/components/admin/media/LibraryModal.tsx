'use client';
import { useEffect, useRef, useState } from 'react';
import { adminFetch } from '../client';
import { MediaPreview } from './MediaPreview';
import { ACCEPT, prettyBytes, uploadMedia } from './upload';
import type { MediaAssetDTO, MediaKind } from './types';

/** Pick an already-uploaded file (or upload a new one) for a slot. */
export function LibraryModal({
  kind,
  onPick,
  onClose,
}: {
  kind: MediaKind;
  onPick: (url: string) => void;
  onClose: () => void;
}) {
  const [rows, setRows] = useState<MediaAssetDTO[] | null>(null);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    adminFetch<{ rows: MediaAssetDTO[] }>(`/api/admin/media?kind=${kind}`)
      .then((r) => setRows(r.rows))
      .catch((e) => setError(e.message));
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [kind, onClose]);
  return (
    <div
      className="lib-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Media library"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="lib-sheet">
        <div className="row-actions" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ fontSize: 18 }}>{kind === 'VIDEO' ? 'Videos' : 'Images'} — library</h2>
          <div className="row-actions">
            <button
              type="button"
              className="btn btn-main btn-sm"
              onClick={() => fileRef.current?.click()}
              disabled={progress != null}
            >
              {progress != null ? `Uploading ${progress}%` : '⬆ Naya upload'}
            </button>
            <button type="button" className="btn btn-line btn-sm" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
        {error && <p className="err">{error}</p>}
        {!rows && !error && <p className="muted">Loading…</p>}
        {rows && !rows.length && <p className="muted">Library khali hai — upload karo.</p>}
        <div className="lib-grid">
          {rows?.map((a) => (
            <button
              type="button"
              key={a.id}
              className="lib-item"
              onClick={() => onPick(a.url)}
              title={a.originalName}
            >
              <MediaPreview url={a.url} kind={a.kind} aspect="4/3" alt={a.alt ?? ''} />
              <span className="lib-name">{a.originalName}</span>
              <span className="muted">
                {prettyBytes(a.bytes)}
                {a.width ? ` · ${a.width}×${a.height}` : ''} ·{' '}
                {a.usedIn?.length ? `${a.usedIn.length}× used` : 'not used'}
              </span>
            </button>
          ))}
        </div>
        <input
          ref={fileRef}
          type="file"
          hidden
          accept={ACCEPT[kind]}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            setProgress(0);
            try {
              const a = await uploadMedia(f, kind, { onProgress: setProgress });
              onPick(a.url);
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Upload failed');
            } finally {
              setProgress(null);
            }
          }}
        />
      </div>
    </div>
  );
}
