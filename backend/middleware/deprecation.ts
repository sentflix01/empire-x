/**
 * middleware/deprecation.ts — Tells clients that a route is deprecated or gone
 * (audit NB-087), with the standard headers:
 *   Deprecation: @<unix seconds>                  (RFC 9745)
 *   Sunset: <HTTP date>                           (RFC 8594)
 *   Link: <documentation>; rel="deprecation"      (RFC 9745 section 3)
 * The list of routes is lib/retiredRoutes.ts.
 */
import type { Request, Response, NextFunction } from 'express';
import { RETIRED_ROUTES } from '../lib/retiredRoutes';

const POLICY_URL = 'https://github.com/sentflix01/empire-x/blob/main/docs/architecture/API_VERSIONING.md';

const headersByRoute = new Map(RETIRED_ROUTES.map((r) => [`${r.method} ${r.path}`, {
  deprecation: `@${Date.parse(`${r.since}T00:00:00Z`) / 1000}`,
  sunset: new Date(`${r.sunset}T00:00:00Z`).toUTCString(),
}]));

export default function deprecation(req: Request, res: Response, next: NextFunction): void {
  // Express matches paths without regard to case or a trailing slash; so does this.
  const found = headersByRoute.get(`${req.method} ${req.path.toLowerCase().replace(/(.)\/+$/, '$1')}`);
  if (found) {
    res.setHeader('Deprecation', found.deprecation);
    res.setHeader('Sunset', found.sunset);
    res.append('Link', `<${POLICY_URL}>; rel="deprecation"; type="text/html"`);
  }
  next();
}

module.exports = deprecation;
