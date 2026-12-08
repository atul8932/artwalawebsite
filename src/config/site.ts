/** Public site URL (safe for client and server). */
export function siteUrl(): string {
  const u = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  return u.replace(/\/+$/, '');
}

/** Hide unresolved business placeholders ("[add]") in production; show them elsewhere so they get fixed. */
export function showPlaceholders(): boolean {
  return (process.env.APP_ENV ?? process.env.NODE_ENV) !== 'production';
}
