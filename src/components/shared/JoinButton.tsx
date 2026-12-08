'use client';
import type { CSSProperties, ReactNode } from 'react';
import { checkoutStore } from './checkout-store';
import { track } from '@/lib/analytics/client';
import type { PlanCode } from '@/types/domain';

export function JoinButton({
  plan,
  className,
  style,
  children,
  location,
}: {
  plan?: PlanCode;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
  location: string;
}) {
  return (
    <button
      type="button"
      className={className}
      style={style}
      data-join=""
      data-plan={plan?.toLowerCase()}
      aria-haspopup="dialog"
      onClick={(e) => {
        track('join_now_clicked', { location, plan: plan ?? 'default' });
        if (plan) track('select_plan', { plan });
        checkoutStore.open(plan ?? null, e.currentTarget);
      }}
    >
      {children}
    </button>
  );
}
