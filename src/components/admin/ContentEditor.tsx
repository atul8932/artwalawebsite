'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from './client';
import type { SiteContent } from '@/features/content/schema';

type Section = Exclude<keyof SiteContent, 'faqs'>;
const SECTIONS: { key: Section; title: string; help?: string }[] = [
  {
    key: 'business',
    title: 'Business & contact',
    help: 'Used in the footer, policy pages, invoices and Razorpay onboarding. Leave blank if not applicable — never guess.',
  },
  {
    key: 'tax',
    title: 'Tax / invoices',
    help: 'Only tick "gstRegistered" and set a rate if you have a real GST registration (confirm the rate and SAC with your CA).',
  },
  {
    key: 'stats',
    title: 'Public numbers',
    help: 'Shown on the landing page. Update with real, current values.',
  },
  { key: 'social', title: 'Social links' },
  { key: 'apps', title: 'App links' },
  { key: 'display', title: 'Display options' },
  {
    key: 'policies',
    title: 'Policies',
    help: 'Leave the long texts empty to use the built-in templates. Tick "legallyReviewed" only after a lawyer/CA review.',
  },
];

function Field({ name, value, onChange }: { name: string; value: unknown; onChange: (v: unknown) => void }) {
  const long = /Text$|Address|instructions/i.test(name);
  if (typeof value === 'boolean')
    return (
      <label>
        <span>
          <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /> {name}
        </span>
      </label>
    );
  const numeric = typeof value === 'number' || /Rate|Count|Percent|studentsTaught/.test(name);
  return (
    <label>
      {name}
      {long ? (
        <textarea
          value={(value as string) ?? ''}
          onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)}
        />
      ) : (
        <input
          type={numeric ? 'number' : 'text'}
          step="any"
          value={value == null ? '' : String(value)}
          onChange={(e) =>
            onChange(e.target.value === '' ? null : numeric ? Number(e.target.value) : e.target.value)
          }
        />
      )}
    </label>
  );
}

export function ContentEditor({ initial }: { initial: SiteContent }) {
  const router = useRouter();
  const [c, setC] = useState(initial);
  const [msg, setMsg] = useState<Record<string, string>>({});
  const save = async (key: keyof SiteContent) => {
    setMsg((m) => ({ ...m, [key]: 'Saving…' }));
    try {
      const next = await adminFetch<SiteContent>('/api/admin/content', {
        method: 'PATCH',
        body: { [key]: c[key] },
      });
      setC(next);
      setMsg((m) => ({ ...m, [key]: '✓ Saved' }));
      router.refresh();
    } catch (e) {
      setMsg((m) => ({ ...m, [key]: '✗ ' + (e instanceof Error ? e.message : 'failed') }));
    }
  };
  return (
    <>
      {SECTIONS.map((s) => (
        <details className="panel" key={s.key}>
          <summary>{s.title}</summary>
          {s.help && <p className="muted">{s.help}</p>}
          <div className="form-grid">
            {Object.entries(c[s.key] as Record<string, unknown>).map(([k, v]) => (
              <Field
                key={k}
                name={k}
                value={v}
                onChange={(nv) =>
                  setC((prev) => ({ ...prev, [s.key]: { ...(prev[s.key] as object), [k]: nv } }))
                }
              />
            ))}
          </div>
          <p style={{ marginTop: 10 }}>
            <button type="button" className="btn btn-main btn-sm" onClick={() => save(s.key)}>
              Save {s.title}
            </button>{' '}
            <span className="muted">{msg[s.key]}</span>
          </p>
        </details>
      ))}
      <details className="panel">
        <summary>FAQs</summary>
        {c.faqs.map((f, i) => (
          <div className="form-grid" key={i} style={{ marginBottom: 10 }}>
            <label>
              Question
              <input
                value={f.q}
                onChange={(e) =>
                  setC((p) => ({
                    ...p,
                    faqs: p.faqs.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)),
                  }))
                }
              />
            </label>
            <label>
              Answer
              <textarea
                value={f.a}
                onChange={(e) =>
                  setC((p) => ({
                    ...p,
                    faqs: p.faqs.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)),
                  }))
                }
              />
            </label>
            <button
              type="button"
              className="btn btn-line btn-sm"
              onClick={() => setC((p) => ({ ...p, faqs: p.faqs.filter((_, j) => j !== i) }))}
            >
              Remove
            </button>
          </div>
        ))}
        <button
          type="button"
          className="btn btn-line btn-sm"
          onClick={() =>
            setC((p) => ({ ...p, faqs: [...p.faqs, { q: 'Naya sawaal?', a: 'Jawab yahan likho.' }] }))
          }
        >
          + Add FAQ
        </button>{' '}
        <button type="button" className="btn btn-main btn-sm" onClick={() => save('faqs')}>
          Save FAQs
        </button>{' '}
        <span className="muted">{msg.faqs}</span>
      </details>
    </>
  );
}
