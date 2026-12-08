'use client';
/**
 * Consent-aware analytics helpers. Nothing is sent until the visitor accepts optional cookies.
 * Never pass names, phone numbers or emails here.
 */
type Params = Record<string, string | number | boolean | undefined | unknown[]>;
type W = Window & {
  gtag?: (...a: unknown[]) => void;
  fbq?: (...a: unknown[]) => void;
  dataLayer?: unknown[];
};

export const CONSENT_KEY = 'aw-consent-v1';
export type ConsentValue = 'granted' | 'denied';

export function readConsent(): ConsentValue | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}
export function writeConsent(v: ConsentValue) {
  try {
    localStorage.setItem(CONSENT_KEY, v);
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new CustomEvent('aw-consent', { detail: v }));
}

const META_MAP: Record<string, string> = {
  view_course: 'ViewContent',
  begin_checkout: 'InitiateCheckout',
  purchase: 'Purchase',
  enrollment_form_submitted: 'Lead',
};

export function track(event: string, params: Params = {}) {
  if (typeof window === 'undefined' || readConsent() !== 'granted') return;
  const w = window as W;
  w.gtag?.('event', event, params);
  const metaEvent = META_MAP[event];
  if (metaEvent && w.fbq) {
    if (metaEvent === 'Purchase')
      w.fbq(
        'track',
        'Purchase',
        { value: params.value, currency: 'INR' },
        { eventID: params.transaction_id },
      );
    else w.fbq('track', metaEvent);
  }
}

/** Fires `purchase` at most once per transaction id (survives refreshes of the success screen). */
export function trackPurchaseOnce(transactionId: string, valueRupees: number, plan: string) {
  const key = 'aw-purchase-' + transactionId;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
  } catch {
    /* if storage is unavailable we still send once per page view */
  }
  track('purchase', {
    transaction_id: transactionId,
    value: valueRupees,
    currency: 'INR',
    items: [{ item_id: plan, item_name: 'Zero se Realistic Portrait ' + plan }],
  });
  track('enrollment_completed', { plan });
}

const UTM_KEY = 'aw-utm';
export type Utm = Partial<Record<'source' | 'medium' | 'campaign' | 'content' | 'term', string>>;

/** First-touch UTM attribution for this browser session (stored in sessionStorage, sent with the lead). */
export function captureUtm() {
  try {
    if (sessionStorage.getItem(UTM_KEY)) return;
    const sp = new URLSearchParams(location.search);
    const utm: Utm = {};
    for (const k of ['source', 'medium', 'campaign', 'content', 'term'] as const) {
      const v = sp.get('utm_' + k);
      if (v) utm[k] = v.slice(0, 120);
    }
    sessionStorage.setItem(UTM_KEY, JSON.stringify({ utm, referrer: document.referrer.slice(0, 300) }));
  } catch {
    /* ignore */
  }
}
export function readUtm(): { utm: Utm; referrer?: string } {
  try {
    return JSON.parse(sessionStorage.getItem(UTM_KEY) ?? '{"utm":{}}');
  } catch {
    return { utm: {} };
  }
}
