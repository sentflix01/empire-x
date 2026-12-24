/** Optional photo check (lib/imageCheck.ts, NB-093): off by default, reports only, never blocks. */
jest.mock('../db/pool', () => ({ __esModule: true, default: { query: jest.fn().mockResolvedValue({ rows: [] }) } }));
jest.mock('../lib/clef', () => ({ askClef: jest.fn(), isConfigured: jest.fn(() => true) }));
import sharp from 'sharp';
import pool from '../db/pool';
import { askClef, isConfigured } from '../lib/clef';
import { imageCheckOn, imageChecksDone, queueImageCheck } from '../lib/imageCheck';

const query = pool.query as unknown as jest.Mock;
const ask = askClef as unknown as jest.Mock;
let data: Buffer;
const upload = (extra = {}) => ({ ownerId: 'u1', url: 'https://files.example/a.jpg', data, mimeType: 'image/jpeg', ...extra });
const answer = (nudity: number, violence: number) => ({ nudity: { type: 'noul', noul: nudity }, violence: { type: 'noul', noul: violence } });

beforeAll(async () => {
  data = await sharp({ create: { width: 1600, height: 900, channels: 3, background: '#2563eb' } })
    .withExif({ IFD0: { Copyright: 'private-exif' } }).jpeg().toBuffer();
});
beforeEach(() => { query.mockClear(); ask.mockReset(); process.env.IMAGE_CHECK = 'on'; });
afterAll(() => { delete process.env.IMAGE_CHECK; });

it('is off unless it is switched on and the keys are set', () => {
  expect(imageCheckOn({})).toBe(false);
  expect(imageCheckOn({ IMAGE_CHECK: 'on' })).toBe(true);
  (isConfigured as unknown as jest.Mock).mockReturnValueOnce(false);
  expect(imageCheckOn({ IMAGE_CHECK: 'on' })).toBe(false);
  delete process.env.IMAGE_CHECK;
  expect(queueImageCheck(upload())).toBe(false);
  expect(ask).not.toHaveBeenCalled();
});

it('sends a small copy without camera data and reports a high score', async () => {
  ask.mockResolvedValue(answer(0.97, 0.1));
  expect(queueImageCheck(upload())).toBe(true);
  await imageChecksDone();
  const [image] = ask.mock.calls[0][0].images as string[];
  const sent = Buffer.from(image.split(',')[1], 'base64');
  expect(await sharp(sent).metadata()).toMatchObject({ width: 512, format: 'jpeg' });
  expect(sent.includes('private-exif')).toBe(false);
  expect(query).toHaveBeenCalledTimes(1);
  expect(query.mock.calls[0][1]).toEqual(['u1', 'Photo check: nudity 97%, violence 10%. https://files.example/a.jpg']);
});

it('reports nothing for an ordinary photo, a missing answer, an error or a video', async () => {
  ask.mockResolvedValueOnce(answer(0.2, 0.3)).mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('down'));
  queueImageCheck(upload()); queueImageCheck(upload()); queueImageCheck(upload());
  expect(queueImageCheck(upload({ mimeType: 'video/mp4' }))).toBe(false);
  await imageChecksDone();
  expect(ask).toHaveBeenCalledTimes(3);
  expect(query).not.toHaveBeenCalled();
});

it('skips photos when too many are waiting', async () => {
  ask.mockResolvedValue(null);
  const accepted = Array.from({ length: 14 }, () => queueImageCheck(upload())).filter(Boolean).length;
  expect(accepted).toBe(10);
  await imageChecksDone();
});
