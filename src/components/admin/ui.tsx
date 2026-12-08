import Link from 'next/link';
import { formatINR } from '@/utils/money';
import { formatDateTimeIST } from '@/utils/time';

export const inr = formatINR;
export const dt = (d: Date | string | null | undefined) => (d ? formatDateTimeIST(d) : '—');

export function Badge({ v }: { v: string }) {
  const tone = /CONFIRMED|CAPTURED|PAID|CONVERTED|SENT|DELIVERED|PROVISIONED|PROCESSED|OPEN/.test(v)
    ? 'ok'
    : /FAILED|DEAD|REFUNDED|CANCELLED|EXPIRED|ABANDONED/.test(v)
      ? 'bad'
      : /REVIEW|PENDING|AUTHORIZED|ATTEMPTED|CREATED|PROCESSING/.test(v)
        ? 'warn'
        : '';
  return <span className={'badge ' + tone}>{v}</span>;
}

export function Pager({
  base,
  page,
  pageSize,
  total,
  params,
}: {
  base: string;
  page: number;
  pageSize: number;
  total: number;
  params: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const href = (p: number) => {
    const sp = new URLSearchParams(
      Object.entries({ ...params, page: String(p) }).filter(([, v]) => v) as [string, string][],
    );
    return `${base}?${sp}`;
  };
  return (
    <div className="pager muted">
      {page > 1 && <Link href={href(page - 1)}>← Prev</Link>}
      <span>
        Page {page} / {pages} · {total} total
      </span>
      {page < pages && <Link href={href(page + 1)}>Next →</Link>}
    </div>
  );
}

export function Filters({
  action,
  fields,
  csvHref,
}: {
  action: string;
  fields: { name: string; label: string; options?: string[]; value?: string }[];
  csvHref?: string;
}) {
  return (
    <form className="filters" action={action} method="get">
      {fields.map((f) =>
        f.options ? (
          <label key={f.name} className="muted">
            {f.label}
            <br />
            <select name={f.name} defaultValue={f.value ?? ''}>
              <option value="">All</option>
              {f.options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
        ) : (
          <label key={f.name} className="muted">
            {f.label}
            <br />
            <input name={f.name} defaultValue={f.value ?? ''} placeholder="Search…" />
          </label>
        ),
      )}
      <button className="btn btn-main btn-sm" type="submit">
        Apply
      </button>
      {csvHref && (
        <a className="btn btn-line btn-sm" href={csvHref}>
          Export CSV
        </a>
      )}
    </form>
  );
}
