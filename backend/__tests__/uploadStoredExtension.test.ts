/**
 * Stored XSS through the file name (QA 2026-11-24): a real PNG uploaded as
 * "x.html" was stored as .html and served as text/html, so HTML hidden in the
 * image would run on the serving domain. The stored extension now comes from
 * the checked type only. Files go to a temporary local folder; no cloud storage.
 */
import fs from 'fs';
import path from 'path';
import express from 'express';
import request from 'supertest';

const TEST_DIR = `uploads-ext-test-${process.pid}`;
process.env.UPLOAD_DIR = TEST_DIR;
delete process.env.SUPABASE_URL;
delete process.env.R2_ACCOUNT_ID;

jest.mock('../middleware/auth', () => ({
  requireAuth: (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    (req as express.Request & { user?: { id: string; role: string } }).user = { id: 'seller-1', role: 'user' };
    next();
  },
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const uploadRouter = require('../routes/upload');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createStorageKey, extensionForType } = require('../middleware/upload');

const app = express();
app.use('/api/upload', uploadRouter);
app.use('/uploads', express.static(path.join(process.cwd(), TEST_DIR)));

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]);

afterEach(() => fs.rmSync(path.join(process.cwd(), TEST_DIR), { recursive: true, force: true }));

describe('stored file names', () => {
  it.each(['x.html', 'x.htm', 'x.svg', 'x.js', 'x.php', 'noextension', 'photo.png'])(
    'a real PNG sent as "%s" is stored and served as .png / image/png', async (filename) => {
      const res = await request(app).post('/api/upload').attach('file', png, { filename, contentType: 'image/png' });
      expect(res.status).toBe(200);
      expect(res.body.url).toMatch(/\.png$/);
      const served = await request(app).get(new URL(res.body.url, 'http://x').pathname);
      expect(served.headers['content-type']).toMatch(/^image\/png/);
    });

  it('cloud storage keys take the extension from the type, never the name', () => {
    expect(createStorageKey('image/png', undefined, 'a')).toBe('uploads/a.png');
    expect(createStorageKey('image/jpeg', undefined, 'a')).toBe('uploads/a.jpg');
    expect(createStorageKey('video/quicktime', undefined, 'a')).toBe('uploads/a.mov');
    expect(extensionForType('text/html')).toBe('');
    expect(extensionForType('IMAGE/PNG')).toBe('.png');
  });
});
