'use client';
/** Small fetch wrapper for the checkout APIs: JSON, timeout, offline detection, Hinglish errors. */
export class ApiError extends Error {
  constructor(
    message: string,
    public code: string,
    public status: number,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string>; timeoutMs?: number } = {},
): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError('Internet connection nahi hai. Connection check karke dobara try karo.', 'OFFLINE', 0);
  }
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? (init.body ? 'POST' : 'GET'),
      headers: { ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...init.headers },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(init.timeoutMs ?? 20_000),
      cache: 'no-store',
      credentials: 'same-origin',
    });
  } catch (e) {
    const timeout = e instanceof DOMException && (e.name === 'TimeoutError' || e.name === 'AbortError');
    throw new ApiError(
      timeout
        ? 'Server respond nahi kar raha. Thodi der mein dobara try karo.'
        : 'Network error. Internet check karke dobara try karo.',
      timeout ? 'TIMEOUT' : 'NETWORK',
      0,
    );
  }
  const json = (await res.json().catch(() => null)) as {
    ok: boolean;
    data?: T;
    error?: { code: string; message: string; details?: { fields?: Record<string, string> } };
  } | null;
  if (!res.ok || !json?.ok) {
    throw new ApiError(
      json?.error?.message ?? 'Kuch gadbad ho gayi. Please dobara try karo.',
      json?.error?.code ?? 'HTTP_' + res.status,
      res.status,
      json?.error?.details?.fields,
    );
  }
  return json.data as T;
}

/** Loads https://checkout.razorpay.com/v1/checkout.js only when the user clicks Pay. */
let rzpPromise: Promise<void> | null = null;
export function loadRazorpay(): Promise<void> {
  if (typeof window !== 'undefined' && (window as unknown as { Razorpay?: unknown }).Razorpay)
    return Promise.resolve();
  rzpPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      rzpPromise = null;
      s.remove();
      reject(
        new ApiError('Payment window load nahi hua. Internet check karke dobara try karo.', 'RZP_SCRIPT', 0),
      );
    };
    document.head.appendChild(s);
  });
  return rzpPromise;
}

const STORE_KEY = 'aw-checkout';
export interface StoredCheckout {
  token: string;
  at: number;
  paying: boolean;
}
export function saveCheckout(c: StoredCheckout) {
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify(c));
  } catch {
    /* ignore */
  }
}
export function loadCheckout(): StoredCheckout | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? 'null') as StoredCheckout | null;
    return v && Date.now() - v.at < 2 * 3600_000 ? v : null;
  } catch {
    return null;
  }
}
export function clearCheckout() {
  try {
    sessionStorage.removeItem(STORE_KEY);
  } catch {
    /* ignore */
  }
}
