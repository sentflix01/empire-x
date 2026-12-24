/** The photo check adds to one open automated report per person (lib/imageCheck.ts, NB-093). */
jest.mock('../../lib/clef', () => ({
  isConfigured: () => true,
  askClef: jest.fn().mockResolvedValue({ nudity: { noul: 0.95 }, violence: { noul: 0.05 } }),
}));
const sharp = require('sharp');
const pool = require('../../db/pool');
const { checkImage } = require('../../lib/imageCheck');

const db = pool.default ?? pool;
let ownerId;
beforeAll(async () => {
  const { rows } = await db.query("INSERT INTO users (email, password_hash) VALUES ($1, 'x') RETURNING id", [`photo-check-${Date.now()}@example.test`]);
  ownerId = rows[0].id;
});
afterAll(async () => {
  await db.query('DELETE FROM reports WHERE target_id = $1', [ownerId]);
  await db.query('DELETE FROM users WHERE id = $1', [ownerId]);
  await db.end();
});

it('keeps one open report and adds further photos to its note', async () => {
  const data = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#fff' } }).png().toBuffer();
  for (const name of ['a', 'b']) {
    expect(await checkImage({ ownerId, url: `https://files.example/${name}.png`, data, mimeType: 'image/png' })).toBe(true);
  }
  const { rows } = await db.query('SELECT target_type, reason, is_automated, details FROM reports WHERE target_id = $1', [ownerId]);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ target_type: 'user', reason: 'auto_flagged', is_automated: true });
  expect(rows[0].details).toMatch(/a\.png\nPhoto check.*b\.png$/);
});
