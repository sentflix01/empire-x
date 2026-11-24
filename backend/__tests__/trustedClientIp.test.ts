import express from 'express';
import request from 'supertest';
import { trustedClientIp, CLIENT_IP_HEADER, PROXY_SECRET_HEADER } from '../lib/trustedClientIp';

const SECRET = 'a'.repeat(40);

function appWith(secret: string) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(trustedClientIp(secret));
  app.get('/ip', (req, res) => res.json({ ip: req.ip, leaked: req.get(PROXY_SECRET_HEADER) ?? null }));
  return app;
}

describe('trustedClientIp', () => {
  it('uses the signed client address from the web app proxy', async () => {
    const res = await request(appWith(SECRET)).get('/ip').set(PROXY_SECRET_HEADER, SECRET).set(CLIENT_IP_HEADER, '203.0.113.7');
    expect(res.body).toEqual({ ip: '203.0.113.7', leaked: null });
  });

  it('ignores the address without the right secret', async () => {
    const res = await request(appWith(SECRET)).get('/ip').set(PROXY_SECRET_HEADER, 'wrong').set(CLIENT_IP_HEADER, '203.0.113.7');
    expect(res.body.ip).not.toBe('203.0.113.7');
    expect(res.body.leaked).toBeNull();
  });

  it('ignores a value that is not an IP address', async () => {
    const res = await request(appWith(SECRET)).get('/ip').set(PROXY_SECRET_HEADER, SECRET).set(CLIENT_IP_HEADER, 'evil, 1.2.3.4');
    expect(res.body.ip).not.toBe('evil, 1.2.3.4');
  });

  it('does nothing when no secret (or a short one) is configured', async () => {
    for (const secret of ['', 'short']) {
      const res = await request(appWith(secret)).get('/ip').set(PROXY_SECRET_HEADER, secret).set(CLIENT_IP_HEADER, '203.0.113.7');
      expect(res.body.ip).not.toBe('203.0.113.7');
    }
  });
});
