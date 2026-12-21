'use strict';

/**
 * Batch 28 (found while aligning the privacy documents with the code), against
 * a real Postgres: deleting an account removes the learner's details (a child's
 * first name, age and date of birth) and a gift recipient's name from the person's orders, as the privacy
 * notice says for the buyer's own details. Another person's order is untouched.
 */
const { pool, createUser, createPublicBusiness, deleteUser } = require('./helpers');
const { anonymizeAccount } = require('../../lib/accountData');

const people = [];
afterAll(async () => { for (const u of people) await deleteUser(u.id).catch(() => undefined); });

it("removes a child's details from the parent's orders when the parent deletes the account", async () => {
  const [parent, other, owner] = [await createUser(), await createUser(), await createUser()];
  people.push(parent, other, owner);
  const shop = await createPublicBusiness(owner.id);
  const apply = async (buyerId) => (await pool.query(
    `INSERT INTO orders (seller_id, business_id, product_title, product_type, quantity, total_price, currency, buyer_id, buyer_name,
                         status, payment_provider, learner_name, learner_age, learner_birth_date, start_term, guardian_consent_at, gift_recipient_name)
     VALUES ($1, $2, 'Application: KG 1', 'admission', 1, 0, 'ETB', $3, 'Test Parent', 'cancelled', 'direct', 'Test Child', '5', '2021-03-04', 'September', NOW(), 'Test Friend')
     RETURNING id`, [owner.id, shop.businessId, buyerId])).rows[0].id;
  const mine = await apply(parent.id);
  const theirs = await apply(other.id);

  const client = await pool.connect();
  try { await client.query('BEGIN'); await anonymizeAccount(client, parent.id); await client.query('COMMIT'); }
  catch (err) { await client.query('ROLLBACK'); throw err; } finally { client.release(); }

  const read = async (id) => (await pool.query(
    'SELECT buyer_name, learner_name, learner_age, learner_birth_date, start_term, gift_recipient_name FROM orders WHERE id = $1', [id])).rows[0];
  expect(await read(mine)).toEqual({ buyer_name: null, learner_name: null, learner_age: null, learner_birth_date: null, start_term: 'September', gift_recipient_name: null });
  expect(await read(theirs)).toMatchObject({ buyer_name: 'Test Parent', learner_name: 'Test Child', learner_age: '5', gift_recipient_name: 'Test Friend' });
});
