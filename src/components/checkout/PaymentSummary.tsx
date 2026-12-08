'use client';
import Link from 'next/link';
import type { SessionSummary } from './types';

/** Step 2 — order summary from the SERVER (price is never computed in the browser). */
export function PaymentSummary({
  summary,
  fallbackBatch,
  payState,
  message,
  invoiceLabel,
  onPay,
  onBack,
  onCheckAgain,
  recoveryHref,
}: {
  summary: SessionSummary | null;
  fallbackBatch: string;
  payState: string;
  message: string;
  invoiceLabel: string;
  onPay: () => void;
  onBack: () => void;
  onCheckAgain: () => void;
  recoveryHref: string | null;
}) {
  const waiting = payState === 'verifying' || payState === 'pending';
  const busy = payState === 'creating' || payState === 'open' || waiting;
  const isReview = payState === 'review';
  return (
    <div id="step2" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h3 id="co-title" tabIndex={-1}>
        {waiting ? 'Payment verify ho raha hai' : isReview ? 'Payment mil gaya' : 'Payment'}
      </h3>
      {summary && (
        <div className="sum">
          <div>
            <span id="sum-plan">{summary.planName}</span>
            <b id="sum-price">{summary.amountText}</b>
          </div>
          <div>
            <span>Batch</span>
            <span>
              {summary.batchLabel} · {summary.startDateText}
            </span>
          </div>
          <div>
            <span>Naam</span>
            <span id="sum-name">{summary.name}</span>
          </div>
        </div>
      )}
      {!summary && !waiting && !isReview && <p className="note-sm">{fallbackBatch}</p>}

      {message && (
        <div className="status-box" role={payState === 'error' || payState === 'failed' ? 'alert' : 'status'}>
          {waiting && <span className="spinner" aria-hidden="true" />}
          <span>{message}</span>
        </div>
      )}

      {waiting || isReview ? (
        <>
          <button
            type="button"
            className="btn btn-line btn-wide"
            style={{ color: 'var(--purple)' }}
            onClick={onCheckAgain}
          >
            Status dobara check karo
          </button>
          {recoveryHref && (
            <p className="note-sm">
              Window band ho jaye to bhi chinta mat karo — <Link href={recoveryHref}>yeh link</Link> save kar
              lo, status yahan dikhega.
            </p>
          )}
        </>
      ) : (
        summary && (
          <>
            <button
              className="btn btn-main btn-wide"
              id="pay"
              type="button"
              onClick={onPay}
              disabled={busy}
              aria-busy={busy}
            >
              {payState === 'creating' ? (
                'Payment window khul raha hai…'
              ) : payState === 'open' ? (
                'Payment chal raha hai…'
              ) : (
                <>
                  {payState === 'failed' || payState === 'cancelled' || payState === 'error'
                    ? 'Dobara pay karo'
                    : 'Pay'}{' '}
                  <span id="pay-amt">{summary.amountText}</span> with UPI / Card →
                </>
              )}
            </button>
            <p className="note-sm">🔒 100% secure payment via Razorpay · {invoiceLabel}</p>
            <button
              type="button"
              className="linkbtn"
              style={{ color: 'var(--muted)' }}
              data-back=""
              onClick={onBack}
              disabled={busy}
            >
              ← Details badlo
            </button>
          </>
        )
      )}
    </div>
  );
}
