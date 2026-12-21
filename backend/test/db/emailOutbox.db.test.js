'use strict';

/**
 * The email outbox (audit NB-086, db/migrate125.js, lib/emailOutbox.ts):
 * an email is stored, sent at once when the provider works, retried with
 * backoff when it does not, marked failed after the last try, never sent
 * twice, and deleted after its retention. Real Postgres; the mail provider
 * is mocked.
 */
jest.mock('../../utils/mailer', () => ({ sendCustomEmail: jest.fn() }));
const { sendCustomEmail } = require('../../utils/mailer');
const { pool, tag } = require('./helpers');
const { queueEmail, drainEmailOutbox, MAX_ATTEMPTS } = require('../../lib/emailOutbox');

const to = () => `outbox-${tag()}@example.test`;
const rowFor = async (email) => (await pool.query('SELECT * FROM email_outbox WHERE to_email=$1', [email])).rows[0];
const due = (email) => pool.query(`UPDATE email_outbox SET next_attempt_at = NOW() - INTERVAL '1 second' WHERE to_email=$1`, [email]);

beforeEach(() => sendCustomEmail.mockReset());
afterAll(async () => { await pool.query(`DELETE FROM email_outbox WHERE to_email LIKE 'outbox-%@example.test'`); });

it('sends at once when the provider works, and clears the body', async () => {
  sendCustomEmail.mockResolvedValue(undefined);
  const email = to();
  await queueEmail(email, 'Order confirmed', '<p>Teff flour 5 kg</p>', 'order_confirmation');
  expect(sendCustomEmail).toHaveBeenCalledWith(email, 'Order confirmed', '<p>Teff flour 5 kg</p>');
  expect(await rowFor(email)).toMatchObject({ status: 'sent', attempts: 1, html: null, kind: 'order_confirmation' });
});

it('keeps a failed email and sends it on a later run', async () => {
  sendCustomEmail.mockRejectedValueOnce(new Error('provider down'));
  const email = to();
  await queueEmail(email, 'Order confirmed', '<p>x</p>', 'order_confirmation');
  let row = await rowFor(email);
  expect(row).toMatchObject({ status: 'pending', attempts: 1, last_error: 'provider down' });
  expect(new Date(row.next_attempt_at).getTime()).toBeGreaterThan(Date.now() + 30_000); // about a minute away
  // Not due yet: the job leaves it.
  sendCustomEmail.mockResolvedValue(undefined);
  await drainEmailOutbox();
  expect((await rowFor(email)).status).toBe('pending');
  await due(email);
  await drainEmailOutbox();
  row = await rowFor(email);
  expect(row).toMatchObject({ status: 'sent', attempts: 2, html: null });
  expect(sendCustomEmail).toHaveBeenCalledTimes(2); // the failed try, then the send
});

it('marks an email failed after the last try', async () => {
  sendCustomEmail.mockRejectedValue(new Error('rejected'));
  const email = to();
  await queueEmail(email, 'S', '<p>x</p>', 'direct_order');
  for (let i = 1; i < MAX_ATTEMPTS; i++) { await due(email); await drainEmailOutbox(); }
  expect(await rowFor(email)).toMatchObject({ status: 'failed', attempts: MAX_ATTEMPTS });
  await due(email);
  await drainEmailOutbox();
  expect((await rowFor(email)).attempts).toBe(MAX_ATTEMPTS);
});

it('never sends one email twice when two runs overlap', async () => {
  let release;
  sendCustomEmail.mockRejectedValueOnce(new Error('down'));
  const email = to();
  await queueEmail(email, 'S', '<p>x</p>', 'direct_order');
  await due(email);
  sendCustomEmail.mockImplementation(() => new Promise((r) => { release = r; }));
  const first = drainEmailOutbox();
  await new Promise((r) => setTimeout(r, 100));
  const second = await drainEmailOutbox();
  release();
  await first;
  expect(second.sent + second.retried + second.failed).toBe(0);
  expect(sendCustomEmail).toHaveBeenCalledTimes(2); // the failed first try, then one send
});

it('releases a claim left by a crashed send', async () => {
  sendCustomEmail.mockResolvedValue(undefined);
  const email = to();
  await pool.query(`INSERT INTO email_outbox (to_email, subject, html, kind, status, attempts, claimed_at, next_attempt_at)
                    VALUES ($1, 'S', '<p>x</p>', 'direct_order', 'sending', 1, NOW() - INTERVAL '20 minutes', NOW() - INTERVAL '20 minutes')`, [email]);
  const out = await drainEmailOutbox();
  expect(out.released).toBeGreaterThanOrEqual(1);
  expect((await rowFor(email)).status).toBe('sent');
});

it('deletes sent rows after 7 days and failed rows after 30', async () => {
  const [a, b, c] = [to(), to(), to()];
  await pool.query(`INSERT INTO email_outbox (to_email, subject, kind, status, created_at) VALUES
    ($1, 'S', 'direct_order', 'sent', NOW() - INTERVAL '8 days'),
    ($2, 'S', 'direct_order', 'failed', NOW() - INTERVAL '8 days'),
    ($3, 'S', 'direct_order', 'failed', NOW() - INTERVAL '31 days')`, [a, b, c]);
  await drainEmailOutbox();
  expect(await rowFor(a)).toBeUndefined();
  expect(await rowFor(b)).toBeDefined();
  expect(await rowFor(c)).toBeUndefined();
});

it('rejects a kind that could carry personal data', async () => {
  await expect(pool.query(`INSERT INTO email_outbox (to_email, subject, kind) VALUES ('a@b.c', 'S', 'Order for Abebe')`)).rejects.toMatchObject({ code: '23514' });
});
