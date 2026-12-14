/**
 * The visitor's country from their network, for the language picker's
 * "Your area" when the device can't share its location (DECISIONS 2026-11-27).
 *
 * Vercel's edge adds `x-vercel-ip-country` (ISO 3166-1 alpha-2) to every
 * request; this only echoes it back to the same visitor. Nothing is stored or
 * logged, and it is not under /api, which is forwarded to the backend.
 * Locally (no Vercel edge) the answer is null.
 */
export function GET(request: Request): Response {
  const raw = request.headers.get('x-vercel-ip-country')?.trim().toUpperCase() ?? '';
  const country = /^[A-Z]{2}$/.test(raw) && raw !== 'XX' ? raw : null;
  return Response.json({ country }, { headers: { 'Cache-Control': 'private, no-store' } });
}
