'use client';
import { useRef, useState } from 'react';
import { ACCEPT, uploadMedia } from './upload';
import { MediaPreview } from './MediaPreview';
import { LibraryModal } from './LibraryModal';
import type { MediaKind } from './types';

/**
 * One media slot: preview + Upload from computer / Choose from library / Paste link / Remove.
 * Calls onChange with the new URL (or null); the parent decides when to save.
 */
export function MediaPicker({
  value,
  onChange,
  kind,
  label,
  aspect,
  allowLink = kind === 'VIDEO',
  alt,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  kind: MediaKind;
  label: string;
  aspect?: string;
  allowLink?: boolean;
  alt?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [library, setLibrary] = useState(false);
  const [linkMode, setLinkMode] = useState(false);
  const [link, setLink] = useState('');

  return (
    <div className="mp-picker">
      <div className="mp-label">{label}</div>
      <MediaPreview url={value} kind={kind} aspect={aspect} alt={alt} />
      {progress != null && (
        <div
          className="mp-progress"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <i style={{ width: progress + '%' }} /> <span>Uploading… {progress}%</span>
        </div>
      )}
      <div className="row-actions">
        <button
          type="button"
          className="btn btn-main btn-sm"
          onClick={() => fileRef.current?.click()}
          disabled={progress != null}
        >
          ⬆ Upload
        </button>
        <button type="button" className="btn btn-line btn-sm" onClick={() => setLibrary(true)}>
          📁 Library se chuno
        </button>
        {allowLink && (
          <button type="button" className="btn btn-line btn-sm" onClick={() => setLinkMode((v) => !v)}>
            🔗 Link paste karo
          </button>
        )}
        {value && (
          <button type="button" className="btn btn-line btn-sm" onClick={() => onChange(null)}>
            ✕ Hatao
          </button>
        )}
      </div>
      {linkMode && (
        <div className="row-actions">
          <input
            type="url"
            placeholder={kind === 'VIDEO' ? 'https://youtu.be/… ya https://…mp4' : 'https://…'}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            style={{ flex: 1, minWidth: 200 }}
            aria-label={`${label} link`}
          />
          <button
            type="button"
            className="btn btn-main btn-sm"
            onClick={() => {
              if (!/^https:\/\//.test(link.trim())) return setError('Link https:// se shuru hona chahiye.');
              setError('');
              onChange(link.trim());
              setLinkMode(false);
              setLink('');
            }}
          >
            Use link
          </button>
        </div>
      )}
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <input
        ref={fileRef}
        type="file"
        hidden
        accept={ACCEPT[kind]}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          setError('');
          setProgress(0);
          try {
            const asset = await uploadMedia(file, kind, { onProgress: setProgress, alt });
            onChange(asset.url);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Upload failed');
          } finally {
            setProgress(null);
          }
        }}
      />
      {library && (
        <LibraryModal
          kind={kind}
          onClose={() => setLibrary(false)}
          onPick={(url) => {
            onChange(url);
            setLibrary(false);
          }}
        />
      )}
    </div>
  );
}
