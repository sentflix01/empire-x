/**
 * lib/healthReviews.ts — service-only reviews for Health & Medical businesses.
 *
 * Owner decision 2026-11-28 (project-brain/DECISIONS.md), to revisit after a
 * legal review: the Ministry of Health Directive No. 1134/2026, as reported by
 * The Reporter, bans testimonials about clinical treatment outcomes in
 * health-service advertising, including websites. Reviews on a health
 * business therefore keep their stars but speak about the service (waiting
 * time, staff, cleanliness, communication), never about treatment results:
 * - new comments with outcome or cure wording are refused with a clear message;
 * - older comments with such wording are hidden (the rating still counts).
 * Behind the flag health_service_reviews.
 *
 * Also for three medical-adjacent Beauty & Personal Care types (owner decision
 * 2026-11-28, Beauty audit F-009): Weight Loss, Body Sculpting and Cosmetic
 * Dentistry, where weight and body results are the same kind of claim.
 */
import pool from '../db/pool';
import { isEnabled } from './featureFlags';

type Queryable = { query: typeof pool.query };

/**
 * Outcome, cure and superiority wording, English and Amharic. Deliberately
 * about results of treatment, not service ("the results came on time" is fine).
 */
const OUTCOME_PATTERNS: RegExp[] = [
  /\b(cured?|cures|curing|healed?|heals|healing)\b/i,
  /\b(recovered|recovery|fully better|i('?m| am) better now|no (more|longer) (pain|sick|ill)|pain (is |was )?gone|got rid of)\b/i,
  /\b(treatment|medicine|therapy|surgery|operation) (worked|was successful|fixed|cleared)\b/i,
  /\b(saved my (life|child|baby)|miracle|life[- ]changing)\b/i,
  /\b(best|better than (any|all|every|other)( other)?) (doctor|dentist|clinic|hospital|surgeon|therapist|treatment|lab|gym)s?\b/i,
  /(ዳንኩ|ዳነ|ዳነች|ተፈወስ|ፈወሰኝ|ፈወሰው|ፈወሳት|ሕይወቴን አተረፈ|ህይወቴን አተረፈ)/,
  // Weight and body results (Beauty audit F-009).
  /\b(lost|lose|losing|dropped|shed)\s+\d+(\.\d+)?\s*(kg|kgs|kilos?|kilograms?|pounds|lbs)\b/i,
  /\b(slimmer|inches off|fat (is |was )?gone|flat(ter)? (stomach|belly)|body transformation|lost (so much )?weight)\b/i,
  /(ኪሎ ቀነስኩ|ኪሎ ቀነሰ|ክብደቴ ቀነሰ|ቀጠንኩ)/,
];

/** Beauty & Personal Care types whose reviews follow the same rule (owner decision 2026-11-28). */
export const SERVICE_ONLY_BEAUTY_TYPES = ['Weight Loss', 'Body Sculpting', 'Cosmetic Dentistry'] as const;

/** True when the text describes a treatment outcome or claims superiority. */
export function mentionsOutcome(text: string | null | undefined): boolean {
  if (!text) return false;
  return OUTCOME_PATTERNS.some((rx) => rx.test(text));
}

export const OUTCOME_MESSAGE =
  'Reviews of health and body-treatment businesses can only describe the service (waiting time, staff, cleanliness, communication). Please remove anything about treatment or weight results.';

/** Whether this business's reviews follow the service-only rule. */
export async function isServiceOnly(businessId: string, userId: string | null, db: Queryable = pool): Promise<boolean> {
  const { rows } = await db.query<{ health: boolean }>(
    `SELECT (business_main_category = 'Health & Medical'
             OR (business_main_category = 'Beauty & Personal Care' AND business_type = ANY($2::text[]))) AS health
       FROM businesses WHERE id = $1`,
    [businessId, [...SERVICE_ONLY_BEAUTY_TYPES]],
  );
  if (!rows[0]?.health) return false;
  return isEnabled('health_service_reviews', userId);
}

/** Hides outcome wording in reviews shown for a service-only business; the rating stays. */
export function screenForDisplay<T extends { comment?: string | null }>(reviews: T[]): Array<T & { comment_hidden?: boolean }> {
  return reviews.map((r) => (mentionsOutcome(r.comment) ? { ...r, comment: null, comment_hidden: true } : r));
}
