/**
 * education.ts — small shared helpers for the Education screens (Education
 * audit F-002 to F-005). Builder A.
 */
import type { SchoolClass } from '@/lib/api/classes';
import { BUILDER_TEMPLATES } from '@/lib/builderSections';

export const classPrice = (c: Pick<SchoolClass, 'is_free' | 'price' | 'currency'>) => (c.is_free ? 'Free' : `${Number(c.price ?? 0).toLocaleString()} ${c.currency}`);

/** Shown next to the "for my child" consent box and on the application form. */
export const GUARDIAN_CONSENT = "I am the child's parent or guardian, and I agree to share their first name and age with this school for this booking.";

/** Shops in the Education category sell things; they take no lessons or enrolments. */
export const EDUCATION_SHOPS = new Set(['School Supply', 'Educational Toys']);

/** Education types that teach: their lesson bookings may be for a child. */
export const isTeachingType = (type?: string | null) => !!type && !EDUCATION_SHOPS.has(type) && (BUILDER_TEMPLATES['Education'] ?? []).includes(type);

/** A learner choice is complete: for me, or for my child with a first name and consent. */
export function learnerReady(l: { forChild: boolean; name: string; consent: boolean }, childRequired = false): boolean {
  if (childRequired && !l.forChild) return false;
  return !l.forChild || (!!l.name.trim() && l.consent);
}

/** The learner fields sent to the server. */
export function learnerBody(l: { forChild: boolean; name: string; age: string; consent: boolean }) {
  return l.forChild
    ? { for_child: true, learner_name: l.name.trim(), ...(l.age.trim() ? { learner_age: l.age.trim() } : {}), guardian_consent: l.consent }
    : {};
}
