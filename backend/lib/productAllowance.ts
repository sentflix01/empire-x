/**
 * lib/productAllowance.ts: outdated, kept for reference (audit NB-483).
 *
 * How many products a business may have is now decided in one place,
 * lib/freeSite.ts: products and bookable services count together, archived
 * ones included, under the plan levels of 23 December 2026
 * (project-brain/DECISIONS.md). New code calls refuseOverItemLimit directly.
 */
import type { Response } from 'express';
import { refuseOverItemLimit } from './freeSite';

/** Answers 403 and returns false when `adding` more products do not fit. */
export async function hasProductRoom(res: Response, businessId: string, adding = 1): Promise<boolean> {
  return adding < 1 || !(await refuseOverItemLimit(res, businessId, adding));
}
