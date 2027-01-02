/**
 * lib/mapLocationNotices.ts: one message to the owner of each business customers can see that has no place on the map
 * (DECISIONS 2027-01-01 "One message to owners who are not on the map").
 *
 * In the app only: no phone push, email or Telegram, so it does not use queueNotification. Behind the flag
 * map_location_notices. Runs as the job map-location-notices.
 */
import pool from '../db/pool';
import { emitNotification } from '../socket';
import { isEnabled } from './featureFlags';
import { liveSubscriptionSql } from './liveBusinessSql';
import logger from './logger';
import { ownerActiveSql } from './siteVisibility';

/** A new business gets this long first: the owner may still be filling in the details. */
const QUIET_HOURS = 24;
const MAX_PER_RUN = 200;

/**
 * Sends what is due and returns how many. The record and the message are one statement: both are saved or neither, and two
 * runs at the same time cannot both send.
 */
export async function sendMapLocationNotices(): Promise<{ sent: number }> {
  if (!(await isEnabled('map_location_notices', null))) return { sent: 0 };
  const { rows } = await pool.query<{ user_id: string } & Record<string, unknown>>(
    `WITH due AS (
       SELECT b.id FROM businesses b
        WHERE (b.latitude IS NULL OR b.longitude IS NULL)
          AND b.created_at < NOW() - make_interval(hours => $1)
          AND EXISTS (SELECT 1 FROM business_subscriptions sub WHERE sub.business_id = b.id AND ${liveSubscriptionSql('sub')})
          AND ${ownerActiveSql('b.owner_id')}
          AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = b.owner_id AND (u.is_seed OR u.is_demo))
          AND NOT EXISTS (SELECT 1 FROM business_deletion_requests d WHERE d.business_id = b.id AND d.status IN ('pending', 'approved'))
          AND NOT EXISTS (SELECT 1 FROM business_notices n WHERE n.business_id = b.id AND n.kind = 'map_location')
        ORDER BY b.created_at, b.id LIMIT $2
     ), claimed AS (
       INSERT INTO business_notices (business_id, kind) SELECT id, 'map_location' FROM due
       ON CONFLICT DO NOTHING RETURNING business_id
     )
     INSERT INTO notifications (user_id, type, title, body, link, is_read, title_am, body_am)
     SELECT b.owner_id, 'business', 'Put ' || COALESCE(NULLIF(LEFT(TRIM(b.business_name), 80), ''), 'your business') || ' on the map',
            'Customers nearby can''t find it on the map yet. Tap to set its location. Only sell online? You can ignore this.',
            '/business/edit?id=' || b.id || '#business-map', FALSE,
            COALESCE('«' || NULLIF(LEFT(TRIM(b.business_name), 80), '') || '»ን', 'ንግድዎን') || ' በካርታው ላይ ያስቀምጡ',
            'በአቅራቢያዎ ያሉ ደንበኞች በካርታው ላይ ገና ሊያገኙት አይችሉም። አካባቢውን ለማስቀመጥ ይንኩ። የሚሸጡት በኦንላይን ብቻ ነው? ይህን መተው ይችላሉ።'
       FROM claimed c JOIN businesses b ON b.id = c.business_id
     RETURNING *`,
    [QUIET_HOURS, MAX_PER_RUN],
  );
  for (const notification of rows) emitNotification(notification.user_id, notification);
  if (rows.length) logger.info({ sent: rows.length }, 'Told owners that their business is not on the map');
  return { sent: rows.length };
}
