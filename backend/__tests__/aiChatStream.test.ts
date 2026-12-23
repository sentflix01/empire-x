import express from 'express';
import request from 'supertest';

// POST /api/ai/chat/stream sends delta events, then one authoritative done event.

// The monthly number has its own tests on Postgres (test/db/planLevels.db.test.js).
jest.mock('../lib/aiUsage', () => ({ takeAiUse: jest.fn(async () => ({ ok: true, limit: 20, higher: true })), returnAiUse: jest.fn(async () => undefined) }));
jest.mock('../middleware/auth', () => ({
  requireAuth: (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    (req as express.Request & { user?: { id: string; role: string; is_demo: boolean } }).user = { id: 'u1', role: 'user', is_demo: false };
    next();
  },
}));
jest.mock('../lib/featureFlags', () => ({ isEnabled: jest.fn().mockResolvedValue(true) }));
jest.mock('../lib/redis', () => ({ getRedis: () => ({ isNoOp: true }) }));
jest.mock('../lib/aiWorkspaceContext', () => ({
  buildWorkspaceContext: jest.fn().mockResolvedValue({
    text: 'data', sources: [{ key: 'P1', label: 'Red onions', href: '/products/p1', kind: 'product' }],
  }),
}));
const mockChatStream = jest.fn();
jest.mock('../lib/ai', () => {
  const actual = jest.requireActual('../lib/ai');
  return { ...actual, isConfigured: () => true, chatStream: (...args: unknown[]) => mockChatStream(...args) };
});

// eslint-disable-next-line @typescript-eslint/no-require-imports
const aiRouter = require('../routes/ai');
const app = express();
app.use(express.json());
app.use('/api/ai', aiRouter);

describe('POST /api/ai/chat/stream', () => {
  const body = { messages: [{ role: 'user', content: 'How are my onions selling?' }] };

  it('streams deltas, then a done event with suggestions and cited sources', async () => {
    mockChatStream.mockImplementation(async (_m: unknown, _o: unknown, onDelta: (t: string) => void) => {
      const chunks = ['[Red onions](/products/p1) sold ', '**3**.', '\nFOLLOW_UPS: Restock? | Promote it?'];
      chunks.forEach(onDelta);
      return chunks.join('');
    });
    const res = await request(app).post('/api/ai/chat/stream').send(body);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/event-stream/);
    const events = res.text.trim().split('\n\n').map((block) => ({
      event: block.match(/^event: (.*)$/m)?.[1],
      data: JSON.parse(block.match(/^data: (.*)$/m)?.[1] ?? 'null'),
    }));
    const streamed = events.filter((e) => e.event === 'delta').map((e) => e.data.text).join('');
    expect(streamed).not.toContain('FOLLOW_UPS');
    expect(streamed).toContain('sold **3**.');
    const done = events.find((e) => e.event === 'done')!.data;
    expect(done.reply).toBe('[Red onions](/products/p1) sold **3**.');
    expect(done.suggestions).toEqual(['Restock?', 'Promote it?']);
    expect(done.sources).toEqual([{ label: 'Red onions', href: '/products/p1', kind: 'product' }]);
  });

  it('sends an error event when the provider fails mid-stream', async () => {
    mockChatStream.mockRejectedValue(new Error('model not found'));
    const res = await request(app).post('/api/ai/chat/stream').send(body);
    expect(res.text).toContain('event: error');
    expect(res.text).toContain('AI_PROVIDER_ERROR');
    expect(res.text).not.toContain('model not found');
  });

  it('answers validation problems with JSON before streaming', async () => {
    const res = await request(app).post('/api/ai/chat/stream').send({ messages: [] });
    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toMatch(/json/);
  });
});
