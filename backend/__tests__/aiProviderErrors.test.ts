/**
 * QA audit D-01 / D-03: the AI routes answer 503 AI_NOT_CONFIGURED without a
 * provider key and 502 AI_PROVIDER_ERROR when the provider fails, without
 * leaking provider details, and every handled 5xx reaches Sentry exactly once.
 */
import express from 'express';
import request from 'supertest';
import { reportServerErrorResponses } from '../lib/sentry';

const chat = jest.fn();
const captureServerError = jest.fn();
let configured = true;

// The monthly number has its own tests on Postgres (test/db/planLevels.db.test.js).
jest.mock('../lib/aiUsage', () => ({ takeAiUse: jest.fn(async () => ({ ok: true, limit: 20, higher: true })), returnAiUse: jest.fn(async () => undefined) }));
jest.mock('../middleware/auth', () => ({
  requireAuth: (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    (req as express.Request & { user?: { id: string } }).user = { id: 'u1' };
    next();
  },
}));
jest.mock('../lib/ai', () => ({
  complete: jest.fn(),
  chat: (...args: unknown[]) => chat(...args),
  isConfigured: () => configured,
}));
jest.mock('../lib/featureFlags', () => ({ isEnabled: async () => true }));
jest.mock('../lib/redis', () => ({ getRedis: () => ({ isNoOp: true }) }));
jest.mock('../lib/sentry', () => ({
  ...jest.requireActual('../lib/sentry'),
  captureServerError: (...args: unknown[]) => captureServerError(...args),
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const aiRouter = require('../routes/ai');
const app = express();
app.use(express.json());
app.use('/api/ai', aiRouter);

const body = { messages: [{ role: 'user', content: 'How do I add a product?' }] };

beforeEach(() => { chat.mockReset(); captureServerError.mockReset(); configured = true; });

describe('POST /api/ai/chat errors', () => {
  it('answers 503 AI_NOT_CONFIGURED when no provider key is set', async () => {
    configured = false;
    const res = await request(app).post('/api/ai/chat').send(body);
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('AI_NOT_CONFIGURED');
    expect(chat).not.toHaveBeenCalled();
  });

  it('answers 502 AI_PROVIDER_ERROR without the provider message and reports the real error', async () => {
    const providerError = new Error('models/gemini-1.5-flash is not found for API version v1beta');
    chat.mockRejectedValue(providerError);
    const res = await request(app).post('/api/ai/chat').send(body);
    expect(res.status).toBe(502);
    expect(res.body.code).toBe('AI_PROVIDER_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('gemini-1.5-flash');
    expect(captureServerError).toHaveBeenCalledWith(providerError, expect.anything(), expect.objectContaining({ feature: 'ai', action: 'chat' }));
  });
});

describe('reportServerErrorResponses', () => {
  function sentryStub() {
    const tags: Record<string, string> = {};
    const stub = {
      tags,
      captureMessage: jest.fn(),
      captureException: jest.fn(),
      withScope: (cb: (scope: { setTag(k: string, v: string): void; setFingerprint(f: string[]): void }) => void) => cb({
        setTag: (k, v) => { tags[k] = v; },
        setFingerprint: () => undefined,
      }),
    };
    return stub;
  }

  function appWith(sentry: ReturnType<typeof sentryStub>) {
    const a = express();
    a.use(reportServerErrorResponses(sentry));
    a.get('/boom', (_req, res) => { res.status(500).json({ error: 'x' }); });
    a.get('/handled', (_req, res) => { res.locals.sentryCaptured = true; res.status(502).json({ error: 'x' }); });
    a.get('/missing', (_req, res) => { res.status(404).json({ error: 'x' }); });
    return a;
  }

  it('reports a handled 5xx response once, tagged with its route and status', async () => {
    const sentry = sentryStub();
    await request(appWith(sentry)).get('/boom');
    expect(sentry.captureMessage).toHaveBeenCalledWith('500 on GET /boom', 'error');
    expect(sentry.tags).toMatchObject({ route: 'GET /boom', status_code: '500' });
  });

  it('skips 4xx responses and errors captureServerError already sent', async () => {
    const sentry = sentryStub();
    await request(appWith(sentry)).get('/missing');
    await request(appWith(sentry)).get('/handled');
    expect(sentry.captureMessage).not.toHaveBeenCalled();
  });
});

describe('Gemini default model', () => {
  it('uses gemini-flash-latest when GEMINI_MODEL is not set (gemini-1.5-flash was shut down)', async () => {
    const saved = { ...process.env };
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }),
    });
    const savedFetch = global.fetch;
    global.fetch = fetchMock as unknown as typeof fetch;
    try {
      Object.assign(process.env, { AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'test-key' });
      delete process.env.GEMINI_MODEL;
      let real: typeof import('../lib/ai') | undefined;
      jest.isolateModules(() => { real = jest.requireActual('../lib/ai'); });
      await expect(real!.complete('hi')).resolves.toBe('ok');
      expect(String(fetchMock.mock.calls[0][0])).toContain('/models/gemini-flash-latest:generateContent');
    } finally {
      global.fetch = savedFetch;
      process.env = saved;
    }
  });
});
