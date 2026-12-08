import 'server-only';
/** CDN-cacheable JSON for public, non-personal data. */
export function publicJson(data: unknown, sMaxAge: number, swr = sMaxAge * 5) {
  return Response.json(
    { ok: true, data },
    { headers: { 'Cache-Control': `public, max-age=0, s-maxage=${sMaxAge}, stale-while-revalidate=${swr}` } },
  );
}
