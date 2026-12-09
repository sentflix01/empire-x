/**
 * Request IDs (audit NB-054): only a safe inbound X-Request-ID is accepted,
 * and every log line written while a request is handled carries the id.
 */
import express from 'express';
import request from 'supertest';
import { Writable } from 'node:stream';
import pino from 'pino';
import requestId, { resolveRequestId, REQUEST_ID_PATTERN } from '../middleware/requestId';
import { currentRequestId } from '../lib/requestContext';

describe('resolveRequestId', () => {
  it.each(['abcd1234', 'req_2026-12-09_abc', 'a'.repeat(64), '3f2b6c1e-0d2a-4b8e-9f57-1a2b3c4d5e6f'])('accepts %s', (id) => {
    expect(resolveRequestId(id)).toBe(id);
  });

  it.each([
    undefined, '', 'short', 'a'.repeat(65), 'has space 123', 'line\nbreak-123', '<script>alert(1)</script>', 'id;drop-table',
  ])('replaces %p with a new UUID', (id) => {
    const out = resolveRequestId(id);
    expect(out).not.toBe(id);
    expect(out).toMatch(/^[0-9a-f-]{36}$/);
    expect(out).toMatch(REQUEST_ID_PATTERN);
  });
});

describe('requestId middleware', () => {
  function build() {
    const lines: Record<string, unknown>[] = [];
    const sink = new Writable({ write(chunk, _enc, done) { lines.push(JSON.parse(String(chunk))); done(); } });
    const log = pino({ mixin: () => { const id = currentRequestId(); return id ? { requestId: id } : {}; } }, sink);
    const app = express();
    app.use(requestId);
    app.use(express.json());
    app.post('/work', async (req, res) => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      log.error({ err: 'boom' }, 'route failed');
      res.json({ id: req.requestId, header: req.headers['x-request-id'] });
    });
    return { app, lines };
  }

  it('keeps a valid inbound id and puts it on every log line, after body parsing and awaits', async () => {
    const { app, lines } = build();
    const res = await request(app).post('/work').set('X-Request-ID', 'client-trace-0001').send({ a: 1 });
    expect(res.headers['x-request-id']).toBe('client-trace-0001');
    expect(res.body).toEqual({ id: 'client-trace-0001', header: 'client-trace-0001' });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ msg: 'route failed', requestId: 'client-trace-0001' });
  });

  it('replaces an unsafe inbound id everywhere it is used', async () => {
    const { app, lines } = build();
    const res = await request(app).post('/work').set('X-Request-ID', 'x'.repeat(200)).send({});
    const id = res.headers['x-request-id'];
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.body).toEqual({ id, header: id });
    expect(lines[0].requestId).toBe(id);
  });

  it('has no request id outside a request', () => {
    expect(currentRequestId()).toBeUndefined();
  });
});
