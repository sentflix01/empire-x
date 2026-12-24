/** NB-311: a pooler that drops our connection settings is noticed. */
import { checkDatabaseSettings, statementTimeoutStatus } from '../lib/databaseSettings';

const db = (row: Record<string, unknown>) => ({ query: jest.fn().mockResolvedValue({ rows: [row] }) }) as never;

it('accepts the settings the pool asks for', async () => {
  expect(await checkDatabaseSettings(db({ ms: 10_000, shown: '10s', schema: 'public' }), 'public')).toEqual([]);
  expect(statementTimeoutStatus()).toBe('10s');
});

it('warns about no timeout, a long one, and another schema', async () => {
  expect(await checkDatabaseSettings(db({ ms: 0, shown: '0', schema: 'public' }), 'public')).toHaveLength(1);
  expect(statementTimeoutStatus()).toBe('none');
  expect(await checkDatabaseSettings(db({ ms: 120_000, shown: '2min', schema: 'other' }), 'public')).toHaveLength(2);
});

it('does not stop the server when the check fails', async () => {
  await expect(checkDatabaseSettings({ query: jest.fn().mockRejectedValue(new Error('down')) } as never)).resolves.toEqual([]);
  expect(statementTimeoutStatus()).toBe('not checked');
});
