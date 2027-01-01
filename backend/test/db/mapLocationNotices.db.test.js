'use strict';

/** One message per business to owners who are not on the map (DECISIONS 2027-01-01), real Postgres. */
jest.mock('../../lib/featureFlags', () => ({ isEnabled: jest.fn().mockResolvedValue(true) }));
jest.mock('../../socket', () => ({ emitNotification: jest.fn() }));
jest.mock('../../routes/push', () => ({ sendPushToUser: jest.fn() }));
const { isEnabled } = require('../../lib/featureFlags');
const { emitNotification } = require('../../socket');
const { sendPushToUser } = require('../../routes/push');
const { sendMapLocationNotices } = require('../../lib/mapLocationNotices');
const { pool, createUser, createPublicBusiness, deleteUser } = require('./helpers');

const users = [];
/** A business made two days ago, without a place on the map, and with what makes it different. */
async function business({ set = '', owner = '', age = '2 days' } = {}) {
  const user = await createUser(); users.push(user);
  const { businessId } = await createPublicBusiness(user.id);
  await pool.query(`UPDATE businesses SET created_at = NOW() - INTERVAL '${age}' ${set} WHERE id = $1`, [businessId]);
  if (owner) await pool.query(`UPDATE users SET ${owner} WHERE id = $1`, [user.id]);
  return { user, businessId };
}
const messages = async ({ user }) => (await pool.query('SELECT type, title, body, link, is_read FROM notifications WHERE user_id = $1', [user.id])).rows;

beforeEach(() => jest.clearAllMocks());
afterAll(async () => { for (const u of users) await deleteUser(u.id); await pool.end(); });

it('tells the owner once, in the app only, with a link to the map of that business', async () => {
  const shop = await business({ set: ", business_name = 'Hana''s Café'" });
  expect((await sendMapLocationNotices()).sent).toBeGreaterThanOrEqual(1);
  const [message, ...more] = await messages(shop);
  expect(more).toEqual([]);
  expect(message).toMatchObject({ type: 'business', title: "Put Hana's Café on the map", link: `/business/edit?id=${shop.businessId}#business-map`, is_read: false });
  expect(emitNotification).toHaveBeenCalledWith(shop.user.id, expect.objectContaining({ title: message.title }));
  expect(sendPushToUser).not.toHaveBeenCalled();

  // Deleting it does not bring it back.
  await pool.query('DELETE FROM notifications WHERE user_id = $1', [shop.user.id]);
  await sendMapLocationNotices();
  expect(await messages(shop)).toEqual([]);
});

it('two runs at the same time send one message', async () => {
  const shop = await business();
  await Promise.all([sendMapLocationNotices(), sendMapLocationNotices(), sendMapLocationNotices()]);
  expect(await messages(shop)).toHaveLength(1);
});

it('leaves out businesses it does not concern', async () => {
  const placed = await business({ set: ', latitude = 9.01, longitude = 38.75' });
  const fresh = await business({ age: '1 hour' });
  const sample = await business({ owner: 'is_seed = TRUE' });
  const leaving = await business({ owner: 'deleted_at = NOW()' });
  const ended = await business();
  await pool.query("UPDATE business_subscriptions SET current_period_end = NOW() - INTERVAL '3 days' WHERE business_id = $1", [ended.businessId]);
  await sendMapLocationNotices();
  for (const one of [placed, fresh, sample, leaving, ended]) expect(await messages(one)).toEqual([]);
});

it('sends nothing while the flag is off, and sends it once it is on', async () => {
  const shop = await business();
  isEnabled.mockResolvedValueOnce(false);
  expect(await sendMapLocationNotices()).toEqual({ sent: 0 });
  expect(await messages(shop)).toEqual([]);
  await sendMapLocationNotices();
  expect(await messages(shop)).toHaveLength(1);
});
