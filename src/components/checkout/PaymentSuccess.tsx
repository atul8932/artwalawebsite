'use client';
import type { CheckoutConfig, StatusInfo } from './types';

/** Step 3 — shown ONLY after the server confirmed the enrollment (verified, captured payment). */
export function PaymentSuccess({
  enrollment,
  config,
  onDone,
}: {
  enrollment: NonNullable<StatusInfo['enrollment']>;
  config: CheckoutConfig;
  onDone: () => void;
}) {
  const app = config.appLinks.android ?? config.appLinks.ios ?? config.appLinks.web;
  return (
    <div id="step3" className="welcome" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h3 id="co-title" tabIndex={-1}>
        🎉 Welcome to Artwala Academy!
      </h3>
      <p>Aapka seat confirm ho gaya. Ab bas 3 kaam:</p>
      <ol>
        <li>
          {app ? (
            <a href={app} target="_blank" rel="noopener noreferrer">
              Artwala Academy app download karo
            </a>
          ) : (
            'Artwala Academy app download karo'
          )}
        </li>
        <li>{config.loginInstructions}</li>
        <li>
          Class 1 <span>{enrollment.startDateText}</span> ko unlock hogi
        </li>
      </ol>
      <div className="sum">
        <div>
          <span>Enrollment ID</span>
          <b>{enrollment.enrollmentCode}</b>
        </div>
        {enrollment.invoiceUrl && (
          <div>
            <span>Receipt</span>
            <a href={enrollment.invoiceUrl} style={{ color: '#7c3aed', fontWeight: 600 }}>
              Download karo
            </a>
          </div>
        )}
      </div>
      {enrollment.whatsappGroupUrl && (
        <a
          className="btn btn-wa btn-wide"
          href={enrollment.whatsappGroupUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          💬 WhatsApp group join karo
        </a>
      )}
      <p className="note-sm">
        Yahi steps aapke WhatsApp pe bhi bheje ja rahe hain. Receipt upar se download kar lo.
      </p>
      <button type="button" className="btn btn-main btn-wide" data-close="" onClick={onDone}>
        Done
      </button>
    </div>
  );
}
