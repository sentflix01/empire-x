'use strict';

/** The digest job stops soon when email is not sending, and says so (it used to wait 2 minutes per website and report done). */
jest.mock('../../utils/mailer', () => ({ sendCustomEmail: jest.fn() }));
const { sendCustomEmail } = require('../../utils/mailer');
const { pool, createUser, createPublicBusiness, deleteUser } = require('./helpers');
const { runDigests, runScheduledDigests } = require('../../scripts/showroom-digests');

let owner;
beforeAll(async () => {
  // Other suites' websites would be counted too.
  await pool.query("UPDATE showrooms SET status='draft' WHERE status='published'");
  owner = await createUser();
  for (let i = 0; i < 5; i += 1) await createPublicBusiness(owner.id);
  process.env.DIGEST_SCHEDULE_ENABLED = 'true';
});
beforeEach(() => sendCustomEmail.mockReset());
afterAll(async () => { delete process.env.DIGEST_SCHEDULE_ENABLED; await deleteUser(owner.id); });

const digestsRecorded = async (n) => {
  for (let i = 0; i < 40; i += 1) {
    const { rows } = await pool.query("SELECT COUNT(*)::int AS n FROM telemetry_events WHERE type='showroom_digest_sent' AND payload->>'email'=$1", [owner.email]);
    if (rows[0].n >= n) return rows[0].n;
    await new Promise((r) => setTimeout(r, 50));
  }
  return 0;
};

describe('showroom digests', () => {
  it('stops after 3 emails in a row fail, and the scheduled job reports it', async () => {
    sendCustomEmail.mockRejectedValue(new Error('Connection timeout'));
    expect(await runDigests()).toEqual({ sent: 0, skipped: 0, failed: 3 });
    expect(sendCustomEmail).toHaveBeenCalledTimes(3);
    await expect(runScheduledDigests()).rejects.toMatchObject({ publicReason: 'digests_not_sent' });
  });

  it('one bad address does not stop the others, and is tried again next time', async () => {
    sendCustomEmail.mockResolvedValue(undefined).mockRejectedValueOnce(new Error('Mailbox not found'));
    expect(await runScheduledDigests()).toEqual({ sent: 4, skipped: 0, failed: 1 });
    expect(sendCustomEmail.mock.calls[0][1]).toMatch(/^🩺 Your ".+" weekly health report — \d+\/100$/);
    expect(await digestsRecorded(4)).toBe(4);
    expect(await runScheduledDigests()).toEqual({ sent: 1, skipped: 4, failed: 0 });
  });
});
