/** All money in the app is integer paise. */
export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) throw new Error('Invalid amount');
  return Math.round(rupees * 100);
}

/** ₹1,499 style (Indian digit grouping, no decimals when whole rupees). */
export function formatINR(paise: number): string {
  const rupees = paise / 100;
  const whole = Number.isInteger(rupees);
  return (
    '₹' +
    rupees.toLocaleString('en-IN', {
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: 2,
    })
  );
}

/** "₹19" per class, rounded down like the original copy (1499 / 75 = 19.98 → ₹19). */
export function perClassINR(paise: number, classes: number): string {
  if (classes <= 0) return formatINR(paise);
  return formatINR(Math.floor(paise / classes / 100) * 100);
}
