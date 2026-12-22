/** Chat search text (services/messageSearch.ts, NB-051). */
jest.mock('../db/pool', () => ({ __esModule: true, default: { query: jest.fn() } }));
import pool from '../db/pool';
import { prefixQuery, searchMessages } from '../services/messageSearch';

const query = pool.query as unknown as jest.Mock;
const search = { userId: 'u1', conversationId: 'c1', limit: 20, offset: 40 };
beforeEach(() => query.mockReset());

it('builds a prefix query without search operators', () => {
  expect(prefixQuery('hot  coff')).toBe('hot & coff:*');
  expect(prefixQuery('a|b & !(c):*')).toBe('a & b & c:*');
  expect(prefixQuery('!!')).toBe('');
});

it('uses one parameter for each placeholder', async () => {
  query.mockResolvedValue({ rows: [{ total: 1 }] });
  await searchMessages({ ...search, query: 'coffee' });
  expect(query).toHaveBeenCalledTimes(2);
  for (const [sql, params] of query.mock.calls as Array<[string, unknown[]]>) {
    expect(new Set(sql.match(/\$\d+/g))).toEqual(new Set(params.map((_, i) => `$${i + 1}`)));
  }
});

it('falls back to a plain match when Postgres rejects the query text', async () => {
  query.mockRejectedValueOnce(new Error('syntax error in tsquery')).mockResolvedValue({ rows: [{ total: 0 }] });
  await expect(searchMessages({ ...search, query: "it's" })).resolves.toMatchObject({ total: 0 });
  const calls = query.mock.calls as Array<[string]>;
  expect(calls[calls.length - 1][0]).not.toContain('to_tsquery');
});
