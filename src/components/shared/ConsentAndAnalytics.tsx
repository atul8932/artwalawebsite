'use client';
import { useEffect, useSyncExternalStore } from 'react';
import Script from 'next/script';
import Link from 'next/link';
import { captureUtm, readConsent, writeConsent, type ConsentValue } from '@/lib/analytics/client';

function subscribeConsent(cb: () => void) {
  window.addEventListener('aw-consent', cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener('aw-consent', cb);
    window.removeEventListener('storage', cb);
  };
}

/**
 * Loads GA4 / Meta Pixel only after the visitor accepts optional cookies (scripts are lazy, after
 * page load, so they never block rendering). If no analytics IDs are configured nothing is shown.
 */
export function ConsentAndAnalytics({ gaId, pixelId }: { gaId?: string; pixelId?: string }) {
  const consent = useSyncExternalStore<ConsentValue | null | 'unknown'>(
    subscribeConsent,
    readConsent,
    () => 'unknown',
  );
  useEffect(() => captureUtm(), []);
  if (!gaId && !pixelId) return null;
  const granted = consent === 'granted';
  return (
    <>
      {consent === null && (
        <div className="toast consent" role="dialog" aria-label="Cookie preferences">
          <span>
            Hum optional analytics cookies use karte hain taaki samajh sakein site kaise use hoti hai.
            Details: <Link href="/privacy-policy">Privacy Policy</Link>
          </span>
          <div className="row2">
            <button type="button" className="btn btn-line" onClick={() => writeConsent('denied')}>
              Sirf zaroori
            </button>
            <button type="button" className="btn btn-main" onClick={() => writeConsent('granted')}>
              Accept
            </button>
          </div>
        </div>
      )}
      {granted && gaId && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`}
            strategy="lazyOnload"
          />
          <Script id="ga4" strategy="lazyOnload">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config',${JSON.stringify(gaId)},{anonymize_ip:true});`}
          </Script>
        </>
      )}
      {granted && pixelId && (
        <Script id="meta-pixel" strategy="lazyOnload">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(pixelId)});fbq('track','PageView');`}
        </Script>
      )}
    </>
  );
}
