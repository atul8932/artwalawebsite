'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { enrollmentFormSchema } from '@/validations/checkout';
import { checkoutStore, useCheckoutState } from '@/components/shared/checkout-store';
import { track, trackPurchaseOnce, readUtm } from '@/lib/analytics/client';
import { api, ApiError, loadRazorpay, saveCheckout, loadCheckout, clearCheckout } from './api';
import type { CheckoutConfig, OrderInfo, SessionSummary, StatusInfo } from './types';
import type { PlanCode } from '@/types/domain';
import { EnrollmentForm, type FormValues, type FormOutput } from './EnrollmentForm';
import { PaymentSummary } from './PaymentSummary';
import { PaymentSuccess } from './PaymentSuccess';

type Step = 1 | 2 | 3;
type PayState =
  'idle' | 'creating' | 'open' | 'verifying' | 'pending' | 'review' | 'failed' | 'cancelled' | 'error';

interface RazorpayInstance {
  open(): void;
  on(
    event: 'payment.failed',
    cb: (r: { error?: { code?: string; description?: string; metadata?: { payment_id?: string } } }) => void,
  ): void;
}
type RazorpayCtor = new (opts: Record<string, unknown>) => RazorpayInstance;

export default function CheckoutModal({ config }: { config: CheckoutConfig }) {
  const { open, plan: requestedPlan, nonce } = useCheckoutState();
  const [step, setStep] = useState<Step>(1);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [checkoutToken, setCheckoutToken] = useState<string | null>(null);
  const [payState, setPayState] = useState<PayState>('idle');
  const [message, setMessage] = useState<string>('');
  const [status, setStatus] = useState<StatusInfo | null>(null);
  const [submitError, setSubmitError] = useState('');
  const idemKey = useRef<string | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const pollAbort = useRef<{ stop: boolean }>({ stop: false });

  const form = useForm<FormValues, unknown, FormOutput>({
    resolver: zodResolver(enrollmentFormSchema),
    // Marketing consent is optional and unchecked by default; terms must be ticked explicitly.
    defaultValues: {
      plan: 'BASIC',
      name: '',
      phone: '',
      email: '',
      marketingConsent: false,
      termsAccepted: false as unknown as true,
    },
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });

  // Opening: honour the plan of the button that was clicked; restore a paid/pending checkout if any.
  // This effect responds to an external event (the global checkout store being opened), so updating
  // local state here is intended.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) return;
    if (requestedPlan) form.setValue('plan', requestedPlan);
    if (step === 3) return;
    const stored = loadCheckout();
    if (stored?.paying) {
      setCheckoutToken(stored.token);
      void refreshStatus(stored.token, { silentNone: true });
    } else if (payState !== 'pending') {
      setStep(1);
      setSubmitError('');
    }
    track('begin_checkout', { plan: (requestedPlan ?? 'BASIC').toLowerCase() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, nonce]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Body scroll lock, Escape, focus trap and focus restore.
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const sheet = sheetRef.current;
    const first = sheet?.querySelector<HTMLElement>('input:not([type=hidden]),button:not(.x),a[href]');
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (payState === 'creating' || payState === 'verifying') return;
        e.preventDefault();
        close();
      } else if (e.key === 'Tab' && sheet) {
        const items = [
          ...sheet.querySelectorAll<HTMLElement>(
            'a[href],button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])',
          ),
        ].filter((el) => el.offsetParent !== null);
        if (!items.length) return;
        const firstEl = items[0]!;
        const lastEl = items[items.length - 1]!;
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, step, payState]);

  // Move focus to the new step's heading for screen-reader users.
  useEffect(() => {
    if (open) sheetRef.current?.querySelector<HTMLElement>('h3')?.focus();
  }, [step, open]);

  useEffect(() => () => void (pollAbort.current.stop = true), []);

  const close = useCallback(() => {
    pollAbort.current.stop = true;
    checkoutStore.close();
    if (step === 3) {
      clearCheckout();
      setStep(1);
      setPayState('idle');
      setStatus(null);
      form.reset();
    }
  }, [step, form]);

  // ---------- Step 1 ----------
  const onSubmit = form.handleSubmit(
    async (v) => {
      setSubmitError('');
      try {
        const { utm, referrer } = readUtm();
        const lead = await api<{ leadToken: string }>('/api/leads', {
          body: { ...v, utm, referrer, source: 'landing' },
        });
        track('enrollment_form_submitted', { plan: v.plan.toLowerCase() });
        const s = await api<{ checkoutToken: string; summary: SessionSummary }>('/api/checkout/session', {
          body: { leadToken: lead.leadToken, plan: v.plan },
        });
        setCheckoutToken(s.checkoutToken);
        setSummary(s.summary);
        idemKey.current = null;
        setPayState('idle');
        setMessage('');
        saveCheckout({ token: s.checkoutToken, at: Date.now(), paying: false });
        setStep(2);
      } catch (e) {
        if (e instanceof ApiError && e.fields) {
          for (const [k, msg] of Object.entries(e.fields))
            form.setError(k as keyof FormValues, { message: msg });
        }
        setSubmitError(e instanceof Error ? e.message : 'Kuch gadbad ho gayi.');
      }
    },
    () => setSubmitError(''),
  );

  // ---------- Status helpers ----------
  const applyStatus = useCallback(
    (s: StatusInfo) => {
      setStatus(s);
      setMessage(s.message);
      if (s.status === 'CONFIRMED' && s.enrollment) {
        setPayState('idle');
        setStep(3);
        saveCheckout({ token: checkoutToken ?? loadCheckout()?.token ?? '', at: Date.now(), paying: false });
        if (s.transactionId)
          trackPurchaseOnce(s.transactionId, s.enrollment.amountPaise / 100, s.enrollment.plan);
      } else if (s.status === 'REVIEW') setPayState('review');
      else if (s.status === 'FAILED') setPayState('failed');
      else if (s.status === 'PENDING') setPayState('pending');
    },
    [checkoutToken],
  );

  async function refreshStatus(token: string, opts: { silentNone?: boolean } = {}) {
    try {
      const s = await api<StatusInfo>('/api/payments/status', { headers: { 'X-Checkout-Token': token } });
      if (s.status === 'NONE' && opts.silentNone) {
        clearCheckout();
        setStep(1);
        return s;
      }
      if (step !== 2 && s.status !== 'CONFIRMED') setStep(2);
      applyStatus(s);
      return s;
    } catch {
      if (opts.silentNone) {
        clearCheckout();
        setStep(1);
      }
      return null;
    }
  }

  /** Polls with backoff for up to ~2 minutes while the server waits for Razorpay confirmation. */
  async function pollUntilSettled(token: string) {
    pollAbort.current = { stop: false };
    const ctl = pollAbort.current;
    const delays = [2000, 3000, 4000, 5000, 8000, 10000, 15000, 20000, 30000, 30000];
    for (const d of delays) {
      if (ctl.stop) return;
      await new Promise((r) => setTimeout(r, d));
      if (ctl.stop) return;
      const s = await refreshStatus(token);
      if (s && s.status !== 'PENDING') return;
    }
  }

  // ---------- Step 2: pay ----------
  async function pay() {
    if (!checkoutToken || payState === 'creating' || payState === 'open' || payState === 'verifying') return;
    setPayState('creating');
    setMessage('');
    idemKey.current ??= crypto.randomUUID();
    try {
      const [order] = await Promise.all([
        api<OrderInfo>('/api/payments/create-order', {
          body: { checkoutToken, idempotencyKey: idemKey.current },
        }),
        loadRazorpay(),
      ]);
      track('payment_initiated', {
        plan: summary?.plan.toLowerCase(),
        value: order.amountPaise / 100,
        currency: 'INR',
      });
      saveCheckout({ token: checkoutToken, at: Date.now(), paying: true });
      const secondsLeft = Math.max(
        120,
        Math.floor((Date.parse(order.reservationExpiresAt) - Date.now()) / 1000),
      );
      const Rzp = (window as unknown as { Razorpay: RazorpayCtor }).Razorpay;
      let failed = false;
      const rzp = new Rzp({
        key: order.keyId,
        order_id: order.razorpayOrderId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'Artwala Academy',
        description: order.description,
        prefill: order.prefill,
        theme: { color: '#28003f' },
        timeout: secondsLeft,
        retry: { enabled: true, max_count: 3 },
        remember_customer: false,
        modal: {
          confirm_close: true,
          ondismiss: () => {
            if (failed) {
              setPayState('failed');
              setMessage(
                'Payment fail ho gaya. Koi paisa kata ho to 5–7 din mein wapas aa jayega. Dobara try kar sakte ho.',
              );
            } else {
              track('payment_cancelled', { plan: summary?.plan.toLowerCase() });
              void api('/api/payments/failure', { body: { checkoutToken, kind: 'cancelled' } }).catch(
                () => {},
              );
              setPayState('cancelled');
              setMessage('Payment complete nahi hua. Jab ready ho, dobara Pay dabao.');
              // In case money was debited but the window was closed, check with the server.
              void refreshStatus(checkoutToken).then((s) => {
                if (s?.status === 'NONE' || s?.status === 'FAILED') {
                  setPayState('cancelled');
                  setMessage('Payment complete nahi hua. Jab ready ho, dobara Pay dabao.');
                }
              });
            }
          },
        },
        handler: async (r: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) => {
          setPayState('verifying');
          setMessage('Payment verify ho raha hai…');
          try {
            const s = await api<StatusInfo>('/api/payments/verify', {
              body: { checkoutToken, ...r },
              timeoutMs: 30_000,
            });
            applyStatus(s);
            if (s.status === 'PENDING') void pollUntilSettled(checkoutToken);
          } catch {
            // Server will still learn about the payment via webhook/reconciliation — show pending, keep polling.
            setPayState('pending');
            setMessage('Payment verify ho raha hai. Page band mat karo — confirm hote hi yahin dikh jayega.');
            void pollUntilSettled(checkoutToken);
          }
        },
      });
      rzp.on('payment.failed', (r) => {
        failed = true;
        track('payment_failed', { plan: summary?.plan.toLowerCase(), code: r.error?.code ?? 'unknown' });
        void api('/api/payments/failure', {
          body: {
            checkoutToken,
            kind: 'failed',
            code: r.error?.code?.slice(0, 60),
            razorpay_payment_id: r.error?.metadata?.payment_id,
          },
        }).catch(() => {});
      });
      setPayState('open');
      rzp.open();
    } catch (e) {
      setPayState('error');
      const err = e as ApiError;
      if (
        err.code === 'CHECKOUT_EXPIRED' ||
        err.code === 'SOLD_OUT' ||
        err.code === 'ENROLLMENT_CLOSED' ||
        err.code === 'PLAN_UNAVAILABLE'
      ) {
        idemKey.current = null;
      }
      if (err.code === 'ALREADY_PAID') {
        void refreshStatus(checkoutToken);
        return;
      }
      setMessage(err.message || 'Kuch gadbad ho gayi. Dobara try karo.');
    }
  }

  if (!open) return null;
  const busy = payState === 'creating' || payState === 'open' || payState === 'verifying';

  return (
    <div
      className="modal"
      id="checkout"
      role="dialog"
      aria-modal="true"
      aria-labelledby="co-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) close();
      }}
    >
      <div className="sheet" ref={sheetRef}>
        <button
          type="button"
          className="x"
          aria-label="Close"
          onClick={close}
          disabled={payState === 'verifying'}
        >
          ×
        </button>
        <div className="steps" aria-hidden="true">
          {[1, 2, 3].map((s) => (
            <i key={s} className={s <= step ? 'on' : undefined}></i>
          ))}
        </div>
        <p className="sr-only" aria-live="polite">
          Step {step} of 3
        </p>

        {step === 1 && (
          <EnrollmentForm form={form} config={config} onSubmit={onSubmit} submitError={submitError} />
        )}

        {step === 2 && (
          <PaymentSummary
            summary={summary}
            fallbackBatch={`${config.batchLabel} · ${config.startDateText}`}
            payState={payState}
            message={message}
            invoiceLabel={config.invoiceLabel}
            onPay={pay}
            onBack={() => {
              setStep(1);
              setPayState('idle');
              setMessage('');
            }}
            onCheckAgain={() => checkoutToken && refreshStatus(checkoutToken)}
            recoveryHref={checkoutToken ? `/enroll/status#${checkoutToken}` : null}
          />
        )}

        {step === 3 && status?.enrollment && (
          <PaymentSuccess enrollment={status.enrollment} config={config} onDone={close} />
        )}
      </div>
    </div>
  );
}

export type { PlanCode };
