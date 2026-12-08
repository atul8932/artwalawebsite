'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from './client';

/** POSTs to an admin API after an explicit confirmation; shows the result inline. */
export function ActionButton({
  url,
  label,
  confirmText,
  body,
  typed,
}: {
  url: string;
  label: string;
  confirmText?: string;
  body?: unknown;
  typed?: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<{ busy: boolean; msg: string }>({ busy: false, msg: '' });
  return (
    <span className="row-actions">
      <button
        type="button"
        className="btn btn-line btn-sm"
        disabled={state.busy}
        onClick={async () => {
          if (typed) {
            const v = window.prompt(`${confirmText ?? ''}\n\nType ${typed} to confirm:`);
            if (v !== typed) return;
          } else if (confirmText && !window.confirm(confirmText)) return;
          setState({ busy: true, msg: '' });
          try {
            const r = await adminFetch<unknown>(url, { body: body ?? {} });
            setState({
              busy: false,
              msg: '✓ ' + (typeof r === 'object' ? JSON.stringify(r).slice(0, 120) : 'done'),
            });
            router.refresh();
          } catch (e) {
            setState({ busy: false, msg: '✗ ' + (e instanceof Error ? e.message : 'failed') });
          }
        }}
      >
        {state.busy ? '…' : label}
      </button>
      {state.msg && <span className="muted">{state.msg}</span>}
    </span>
  );
}

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="linkbtn"
      style={{ padding: 0, fontSize: 13 }}
      onClick={async () => {
        await adminFetch('/api/admin/auth/logout', { body: {} }).catch(() => {});
        router.replace('/admin/login');
        router.refresh();
      }}
    >
      Logout
    </button>
  );
}
