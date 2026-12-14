'use strict';

/**
 * Redis TLS defaults (lib/redis.ts redisTlsOptions).
 * Certificates must be verified unless REDIS_TLS_REJECT_UNAUTHORIZED=false,
 * so a network attacker cannot impersonate the Redis server.
 */

jest.mock('../lib/logger', () => ({ warn: jest.fn(), info: jest.fn(), error: jest.fn(), debug: jest.fn() }));

const { redisTlsOptions } = require('../lib/redis');

describe('redisTlsOptions', () => {
  test('verifies certificates for rediss:// when the variable is unset', () => {
    expect(redisTlsOptions('rediss://default:x@example.upstash.io:6379', {}))
      .toEqual({ tls: { rejectUnauthorized: true } });
  });

  test('keeps verification on for any value other than "false"', () => {
    for (const v of ['true', 'TRUE', '0', '', 'no']) {
      expect(redisTlsOptions('rediss://h:6379', { REDIS_TLS_REJECT_UNAUTHORIZED: v }))
        .toEqual({ tls: { rejectUnauthorized: true } });
    }
  });

  test('turns verification off only for the exact value "false"', () => {
    expect(redisTlsOptions('rediss://h:6379', { REDIS_TLS_REJECT_UNAUTHORIZED: 'false' }))
      .toEqual({ tls: { rejectUnauthorized: false } });
  });

  test('adds no TLS options for plain redis:// or a missing URL', () => {
    expect(redisTlsOptions('redis://localhost:6379', {})).toEqual({});
    expect(redisTlsOptions(undefined, {})).toEqual({});
  });
});
