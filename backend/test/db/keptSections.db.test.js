'use strict';

/** migrate133: websites and businesses that exist keep what they have; a second run changes nothing. */
const { pool, createUser, deleteUser, tag } = require('./helpers');
const migrate133 = require('../../db/migrate133');

let owner;
beforeAll(async () => { owner = await createUser(); });
afterAll(async () => { await migrate133(pool); await deleteUser(owner.id); });

it('writes the moved section types and the notice period once', async () => {
  const business = async (tier, days) => {
    const { rows: [b] } = await pool.query(`INSERT INTO businesses (owner_id, business_name, business_category) VALUES ($1, $2, 'shop') RETURNING id`, [owner.id, `Kept ${tag()}`]);
    if (tier) await pool.query(`INSERT INTO business_subscriptions (business_id, tier, status, current_period_end) VALUES ($1, $2, 'active', NOW() + $3 * INTERVAL '1 day')`, [b.id, tier, days]);
    return b.id;
  };
  const site = async (sections) => (await pool.query(
    `INSERT INTO showrooms (owner_id, title, category, status, slug, sections) VALUES ($1, 'K', 'Education', 'draft', $2, $3) RETURNING id`, [owner.id, `kept-${tag()}`, sections])).rows[0].id;
  const free = await business(null); const year = await business('premium', 300); const short = await business('premium', 5);
  const moved = await site(JSON.stringify([{ type: 'hero' }, { type: 'rooms' }, { key: 'offer', text: 'tours' }]));
  const basic = await site(JSON.stringify([{ type: 'hero' }, { type: 'about', text: 'our "classes" and rooms' }]));
  const broken = await site('not json');

  // Back to how the database was before, inside this test's own database.
  await pool.query('ALTER TABLE showrooms DROP COLUMN kept_sections');
  await pool.query('ALTER TABLE businesses DROP COLUMN earlier_features_until');
  await pool.query('ALTER TABLE business_subscriptions DROP COLUMN enterprise_until');
  await migrate133(pool);

  const kept = async (id) => (await pool.query('SELECT kept_sections FROM showrooms WHERE id = $1', [id])).rows[0].kept_sections;
  expect([await kept(moved), await kept(basic), await kept(broken)]).toEqual([['offer', 'rooms'], null, null]);
  const days = async (id) => (await pool.query('SELECT ROUND(EXTRACT(EPOCH FROM earlier_features_until - NOW()) / 86400)::int AS d FROM businesses WHERE id = $1', [id])).rows[0].d;
  expect([await days(free), await days(year), await days(short)]).toEqual([30, 300, 30]);

  const later = await site(JSON.stringify([{ type: 'offer' }]));
  const newer = await business(null);
  await migrate133(pool);
  expect(await kept(later)).toBeNull();
  expect((await pool.query('SELECT earlier_features_until AS u FROM businesses WHERE id = $1', [newer])).rows[0].u).toBeNull();
});
