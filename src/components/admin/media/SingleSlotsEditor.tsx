'use client';
import { useState } from 'react';
import { adminFetch } from '../client';
import { MediaPicker } from './MediaPicker';
import type { SlotGroup } from '@/features/content/media-slots';

type MediaValues = Record<string, string | null>;

export function SingleSlotsEditor({ group, initial }: { group: SlotGroup; initial: MediaValues }) {
  const [values, setValues] = useState<MediaValues>(() =>
    Object.fromEntries(group.slots.map((s) => [s.key, initial[s.key] ?? null])),
  );
  const [saved, setSaved] = useState(values);
  const [msg, setMsg] = useState('');
  const dirty = group.slots.some((s) => values[s.key] !== saved[s.key]);
  return (
    <section className="panel media-section" aria-labelledby={`sec-${group.id}`}>
      <SectionHead
        id={`sec-${group.id}`}
        title={group.section}
        where={group.where}
        recommended={group.recommended}
      />
      <div className="mp-grid">
        {group.slots.map((s) => (
          <MediaPicker
            key={s.key}
            label={s.label}
            kind={s.kind}
            value={values[s.key] ?? null}
            onChange={(url) => setValues((v) => ({ ...v, [s.key]: url }))}
            allowLink
          />
        ))}
      </div>
      <p className="row-actions" style={{ marginTop: 12 }}>
        <button
          type="button"
          className="btn btn-main btn-sm"
          disabled={!dirty}
          onClick={async () => {
            setMsg('Saving…');
            try {
              await adminFetch('/api/admin/content', { method: 'PATCH', body: { media: values } });
              setSaved(values);
              setMsg('✓ Saved — website pe 1 minute mein dikh jayega');
            } catch (e) {
              setMsg('✗ ' + (e instanceof Error ? e.message : 'failed'));
            }
          }}
        >
          Save this section
        </button>
        {dirty && <span className="badge warn">Unsaved changes</span>}
        <span className="muted">{msg}</span>
      </p>
    </section>
  );
}

export function SectionHead({
  id,
  title,
  where,
  recommended,
  extra,
}: {
  id: string;
  title: string;
  where: string;
  recommended: string;
  extra?: React.ReactNode;
}) {
  return (
    <header className="media-head">
      <h2 id={id}>{title}</h2>
      <p>
        <b>Website pe kahan dikhta hai:</b> {where}
      </p>
      <p className="muted">
        <b>Best size:</b> {recommended}
      </p>
      {extra}
    </header>
  );
}
