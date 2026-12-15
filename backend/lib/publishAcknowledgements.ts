/**
 * lib/publishAcknowledgements.ts — which topics a site needs acknowledged
 * before it is published (owner decision 29 Nov 2026; migrate108). Builder A.
 * Topics come from lib/contentRules.ts (the Studio has the same rules); the
 * server adds what only it knows (a bookable service with a deposit). Behind
 * the flag publish_acknowledgements.
 */
import pool from '../db/pool';
import { isEnabled } from './featureFlags';
import { TOPICS, riskyPhrases, topicsFor, type RiskyHit, type Topic, type TopicId } from './contentRules';

type Queryable = { query: typeof pool.query };

function parseSections(raw: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(raw)) return raw as Array<Record<string, unknown>>;
  if (typeof raw === 'string') { try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch { return []; } }
  return [];
}

function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => strings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => strings(v, out));
  return out;
}

export interface PublishCheck {
  topics: Array<Topic & { acknowledged: boolean }>;
  missing: TopicId[];
  phrases: RiskyHit[];
  required: boolean;
}

/** The topics this business's site touches, whether each is acknowledged, and the risky wording found. */
export async function publishCheck(db: Queryable, businessId: string, sections: unknown, userId: string | null): Promise<PublishCheck> {
  const list = parseSections(sections);
  const { rows: [biz] } = await db.query<{ main_category: string | null; type: string | null; deposits: boolean }>(
    `SELECT business_main_category AS main_category, business_type AS type,
            EXISTS (SELECT 1 FROM appointment_services s WHERE s.business_id = b.id AND s.active AND s.deposit_amount IS NOT NULL) AS deposits
       FROM businesses b WHERE id=$1`,
    [businessId],
  );
  const ids = new Set<TopicId>(topicsFor({ main_category: biz?.main_category, type: biz?.type }, list));
  if (biz?.deposits && list.some((s) => s?.type === 'booking')) ids.add('deposits');
  const { rows: acks } = await db.query<{ topic: string; guide_version: number }>('SELECT topic, guide_version FROM publish_acknowledgements WHERE business_id=$1', [businessId]);
  const done = (t: Topic) => acks.some((a) => a.topic === t.id && a.guide_version === t.version);
  const topics = TOPICS.filter((t) => ids.has(t.id)).map((t) => ({ ...t, acknowledged: done(t) }));
  const required = await isEnabled('publish_acknowledgements', userId);
  const seen = new Set<string>();
  const phrases = strings(list).flatMap((text) => riskyPhrases(text)).filter((h) => { const k = `${h.topic}:${h.phrase.toLowerCase()}`; if (seen.has(k)) return false; seen.add(k); return true; });
  return { topics, missing: required ? topics.filter((t) => !t.acknowledged).map((t) => t.id) : [], phrases, required };
}

/** Records the owner's acknowledgement of these topics at their current guide versions. */
export async function acknowledge(db: Queryable, businessId: string, userId: string, topicIds: string[]): Promise<TopicId[]> {
  const topics = TOPICS.filter((t) => topicIds.includes(t.id));
  for (const t of topics) {
    await db.query(
      'INSERT INTO publish_acknowledgements (business_id, user_id, topic, guide_version) VALUES ($1,$2,$3,$4) ON CONFLICT (business_id, topic, guide_version) DO NOTHING',
      [businessId, userId, t.id, t.version],
    );
  }
  return topics.map((t) => t.id);
}
