// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Countdown } from '@/components/shared/Countdown';
import { JoinButton } from '@/components/shared/JoinButton';
import { checkoutStore } from '@/components/shared/checkout-store';
import { FAQSection } from '@/components/landing/FAQSection';
import { DEFAULT_SITE_CONTENT } from '@/features/content/schema';

describe('Countdown', () => {
  it('renders "–" first (like the original before JS), then the time left to the server deadline', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'Date', 'queueMicrotask'] });
    vi.setSystemTime(new Date('2026-12-08T06:00:00Z'));
    render(<Countdown target="2026-12-13T18:29:00Z" className="tm" />);
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText(/^5d 12h 2[89]m \d{2}s$/)).toBeInTheDocument();
    vi.useRealTimers();
  });
});

describe('JoinButton', () => {
  it('opens checkout with the requested plan', async () => {
    render(
      <JoinButton plan="PRO" className="btn btn-pro" location="test">
        Join as Pro
      </JoinButton>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Join as Pro' }));
    expect(checkoutStore.get()).toMatchObject({ open: true, plan: 'PRO' });
  });
});

describe('FAQSection', () => {
  it('renders every FAQ as an accessible native disclosure', () => {
    render(<FAQSection faqs={DEFAULT_SITE_CONTENT.faqs} />);
    expect(screen.getAllByRole('group')).toHaveLength(8);
    expect(screen.getByText('Kya refund milta hai?')).toBeInTheDocument();
  });
});
