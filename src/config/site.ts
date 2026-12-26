/** Public site URL (safe for client and server). */
export function siteUrl(): string {
  const u = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  return u.replace(/\/+$/, '');
}
