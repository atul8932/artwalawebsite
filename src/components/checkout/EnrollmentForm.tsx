'use client';
import Link from 'next/link';
import type { UseFormReturn } from 'react-hook-form';
import type { z } from 'zod';
import type { enrollmentFormSchema } from '@/validations/checkout';
import type { CheckoutConfig } from './types';

export type FormValues = z.input<typeof enrollmentFormSchema>;
export type FormOutput = z.output<typeof enrollmentFormSchema>;

/** Step 1 — same markup/classes as the prototype; validation shared with the server (Zod). */
export function EnrollmentForm({
  form,
  config,
  onSubmit,
  submitError,
}: {
  form: UseFormReturn<FormValues, unknown, FormOutput>;
  config: CheckoutConfig;
  onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>;
  submitError: string;
}) {
  const { register, formState } = form;
  const { errors, isSubmitting } = formState;
  const firstError =
    errors.name?.message ??
    errors.phone?.message ??
    errors.email?.message ??
    errors.termsAccepted?.message ??
    errors.plan?.message;
  const msg = submitError || firstError || '';
  const desc = (k: keyof FormValues) =>
    errors[k] ? { 'aria-invalid': true as const, 'aria-describedby': 'err1' } : {};
  return (
    <form id="step1" noValidate onSubmit={onSubmit}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h3 id="co-title" tabIndex={-1}>
          <span>{config.batchLabel}</span> join karo
        </h3>
        <fieldset className="plan" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
          <legend className="sr-only">Plan choose karo</legend>
          <label>
            <input type="radio" value="BASIC" id="plan-basic" {...register('plan')} /> Basic{' '}
            <span className="pp">{config.basicPriceText}</span>
          </label>
          {config.proPriceText && (
            <label>
              <input type="radio" value="PRO" id="plan-pro" {...register('plan')} /> Pro · only{' '}
              <span>{config.proCapacity}</span> seats <span className="pp">{config.proPriceText}</span>
            </label>
          )}
        </fieldset>
        <label htmlFor="f-name">
          Aapka naam
          <input
            id="f-name"
            autoComplete="name"
            placeholder="Jaise: Pooja Sharma"
            required
            maxLength={80}
            {...desc('name')}
            {...register('name')}
          />
        </label>
        <label htmlFor="f-phone">
          WhatsApp number
          <input
            id="f-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="10 digit number"
            maxLength={14}
            required
            {...desc('phone')}
            {...register('phone')}
          />
        </label>
        <label htmlFor="f-email">
          Email (invoice ke liye)
          <input
            id="f-email"
            type="email"
            autoComplete="email"
            placeholder="aap@gmail.com"
            required
            maxLength={120}
            {...desc('email')}
            {...register('email')}
          />
        </label>
        <label className="chk" htmlFor="f-terms">
          <input type="checkbox" id="f-terms" {...desc('termsAccepted')} {...register('termsAccepted')} />
          <span>
            Maine{' '}
            <Link href="/terms-and-conditions" target="_blank">
              Terms
            </Link>
            ,{' '}
            <Link href="/refund-policy" target="_blank">
              Refund Policy
            </Link>{' '}
            aur{' '}
            <Link href="/privacy-policy" target="_blank">
              Privacy Policy
            </Link>{' '}
            padh li hai aur accept karta/karti hoon.
          </span>
        </label>
        <label className="chk" htmlFor="f-consent">
          <input type="checkbox" id="f-consent" {...register('marketingConsent')} />
          <span>
            (Optional) Artwala Academy mujhe course updates aur offers ke liye WhatsApp/call kar sakti hai.
          </span>
        </label>
        <p className="err" id="err1" role="alert" hidden={!msg}>
          {msg}
        </p>
        <button className="btn btn-main btn-wide" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Ek second…' : 'Continue to payment →'}
        </button>
        <p className="note-sm">🔒 Aapki details safe hain. Hum spam nahi karte.</p>
      </div>
    </form>
  );
}
