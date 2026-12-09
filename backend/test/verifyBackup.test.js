'use strict';

/**
 * verify-backup.js drops the public schema of its target, so the target guard
 * must refuse anything that could be a real database (audit NB-067).
 */

jest.mock('../lib/logger', () => ({ warn: jest.fn(), info: jest.fn(), error: jest.fn(), debug: jest.fn() }));

const { assertSafeTarget, publicTablesInToc, sameDatabase } = require('../scripts/verify-backup');

const noArgs = ['node', 'verify-backup.js'];
const remoteOk = ['node', 'verify-backup.js', '--allow-remote-target'];

describe('assertSafeTarget', () => {
  test('requires a target', () => {
    expect(() => assertSafeTarget('', {}, noArgs)).toThrow(/required/);
  });

  test('accepts a local scratch database', () => {
    expect(() => assertSafeTarget('postgres://u:p@localhost:5432/verify_tmp', {}, noArgs)).not.toThrow();
    expect(() => assertSafeTarget('postgresql://u:p@127.0.0.1/verify_tmp', {}, noArgs)).not.toThrow();
  });

  test('refuses the DATABASE_URL database, even on localhost and with the flag', () => {
    const env = { DATABASE_URL: 'postgres://app:secret@localhost:5432/nodbusiness' };
    expect(() => assertSafeTarget('postgres://other:pw@localhost/nodbusiness', env, remoteOk))
      .toThrow(/same database as DATABASE_URL/);
  });

  test('refuses the BACKUP_DATABASE_URL database', () => {
    const url = 'postgres://postgres:pw@db.abcdef.supabase.co:5432/postgres';
    expect(() => assertSafeTarget(url, { BACKUP_DATABASE_URL: url }, remoteOk))
      .toThrow(/same database as BACKUP_DATABASE_URL/);
  });

  test.each([
    'postgres://postgres:pw@db.abcdef.supabase.co:5432/postgres',
    'postgres://postgres.abcdef:pw@aws-0-eu-west-1.pooler.supabase.com:6543/postgres',
    'postgres://u:pw@dpg-123.oregon-postgres.render.com/app',
    'postgres://u:pw@pooler.example.net/app',
  ])('refuses hosted database host %s without the flag', (url) => {
    expect(() => assertSafeTarget(url, {}, noArgs)).toThrow(/hosted .*database host/);
  });

  test('refuses any non-local host without the flag', () => {
    expect(() => assertSafeTarget('postgres://u:pw@scratch.example.net/tmp', {}, noArgs)).toThrow(/not localhost/);
  });

  test('--allow-remote-target lets a disposable remote database through', () => {
    expect(() => assertSafeTarget('postgres://u:pw@scratch.example.net/tmp', {}, remoteOk)).not.toThrow();
  });

  test('still refuses production-looking URLs with the flag', () => {
    expect(() => assertSafeTarget('postgres://u:pw@production-db.example.net/app', {}, remoteOk)).toThrow(/production/);
  });

  test('refuses an unparsable URL', () => {
    expect(() => assertSafeTarget('not a url', {}, remoteOk)).toThrow(/postgres:\/\//);
  });
});

describe('sameDatabase', () => {
  test('matches on host, port and database name, ignoring credentials', () => {
    expect(sameDatabase('postgres://a:b@h:5432/db', 'postgres://c:d@h/db')).toBe(true);
    expect(sameDatabase('postgres://a:b@h:5432/db', 'postgres://a:b@h:5432/other')).toBe(false);
    expect(sameDatabase('postgres://a:b@h/db', undefined)).toBe(false);
  });
});

describe('publicTablesInToc', () => {
  test('lists public tables only', () => {
    const toc = [
      ';',
      '; Archive created at 2026-12-01',
      '215; 1259 16390 TABLE public users postgres',
      '216; 1259 16400 TABLE public businesses postgres',
      '217; 1259 16410 TABLE auth users supabase_auth_admin',
      '4000; 0 16390 TABLE DATA public users postgres',
      '218; 1259 16420 SEQUENCE public users_id_seq postgres',
    ].join('\n');
    expect(publicTablesInToc(toc)).toEqual(['businesses', 'users']);
  });
});
