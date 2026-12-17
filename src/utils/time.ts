export const IST_TIMEZONE = 'Asia/Kolkata';
const IST_OFFSET_MS = 330 * 60_000;

/**
 * Original behaviour from the HTML prototype: enrollment closes on the coming Sunday 23:59 IST
 * (next week's Sunday if we are already past it). Used only to *suggest* dates for a new batch
 * in the admin panel and in seed data — the live site always shows the dates stored on the batch.
 */
export function nextSundayCloseUtc(now: Date = new Date()): Date {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const d = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), 23, 59, 0));
  d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7));
  if (d.getTime() <= ist.getTime()) d.setUTCDate(d.getUTCDate() + 7);
  return new Date(d.getTime() - IST_OFFSET_MS);
}

/** The Monday after a Sunday-23:59-IST close, at 00:00 IST. */
export function mondayAfterClose(closeUtc: Date): Date {
  return new Date(closeUtc.getTime() + 60_000);
}

/** "14 Dec" in IST (matches the original `toLocaleDateString('en-IN', {day, month:'short'})`). */
export function formatShortDateIST(date: Date | string): string {
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: IST_TIMEZONE,
  });
}

/** "Monday" etc. in IST — the real weekday of a batch start date (set in the admin panel). */
export function weekdayIST(date: Date | string): string {
  return new Date(date).toLocaleDateString('en-IN', { weekday: 'long', timeZone: IST_TIMEZONE });
}

export function formatDateTimeIST(date: Date | string): string {
  return new Date(date).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: IST_TIMEZONE,
  });
}

/** Same output format as the prototype: "5d 12h 29m 00s" / "12h 29m 00s". */
export function formatCountdown(msRemaining: number): string {
  let ms = Math.max(0, msRemaining);
  const d = Math.floor(ms / 864e5);
  ms -= d * 864e5;
  const h = Math.floor(ms / 36e5);
  ms -= h * 36e5;
  const m = Math.floor(ms / 6e4);
  const s = Math.floor((ms - m * 6e4) / 1e3);
  const p = (n: number) => String(n).padStart(2, '0');
  return (d ? d + 'd ' : '') + p(h) + 'h ' + p(m) + 'm ' + p(s) + 's';
}

/** yyyy-mm-dd of a date in IST, for grouping daily trends. */
export function istDayKey(date: Date): string {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}
