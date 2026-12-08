'use client';
/** Admin fetch helper (same-origin cookie session; server enforces auth, roles, MFA and CSRF origin checks). */
export async function adminFetch<T = unknown>(
  url: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const res = await fetch(url, {
    method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'),
    headers: init.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const j = (await res.json().catch(() => null)) as {
    ok?: boolean;
    data?: T;
    error?: { message?: string; details?: { fields?: Record<string, string> } };
  } | null;
  if (!res.ok || !j?.ok) {
    const fields = j?.error?.details?.fields;
    throw new Error(
      (j?.error?.message ?? `Request failed (${res.status})`) +
        (fields
          ? ' — ' +
            Object.entries(fields)
              .map(([k, v]) => `${k}: ${v}`)
              .join('; ')
          : ''),
    );
  }
  return j.data as T;
}
