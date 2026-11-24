import express from 'express';
import request from 'supertest';
import pool from '../db/pool';

// A tx_ref that is not one of ours (`empx-…`, letters, digits, - and _) is
// refused before any lookup, so it can never be echoed into a redirect.
const mockPool = pool as unknown as { query: jest.Mock };
const previousChapaSecret = process.env.CHAPA_SECRET_KEY;
let app: express.Express;

beforeAll(() => {
  process.env.CHAPA_SECRET_KEY = 'SANDBOX';
  app = express();
  app.use('/api/orders', require('../routes/orders'));
  app.use('/api/wallet', require('../routes/wallet'));
});

afterAll(() => {
  if (previousChapaSecret === undefined) delete process.env.CHAPA_SECRET_KEY;
  else process.env.CHAPA_SECRET_KEY = previousChapaSecret;
});

describe.each([
  ['wallet', '/api/wallet/topup/chapa/verify/'],
  ['orders', '/api/orders/chapa/verify/'],
])('%s Chapa verifier', (_name, base) => {
  beforeEach(() => mockPool.query.mockClear());

  it.each(['x%26topup%3Dsuccess', 'x%3Fnext%3D%2F%2Fevil.example', '%3Cscript%3E', 'a'.repeat(101)])(
    'refuses the reference %s without a lookup or redirect',
    async (ref) => {
      const res = await request(app).get(base + ref).set('Accept', 'text/html');
      expect(res.status).toBe(404);
      expect(res.headers.location).toBeUndefined();
      expect(mockPool.query).not.toHaveBeenCalled();
    },
  );
});
