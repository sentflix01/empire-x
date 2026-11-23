/**
 * Production, 23 Nov: one assistant question waited 117 s with no answer and
 * no error. Every provider call now has a time limit (AI_REQUEST_TIMEOUT_MS)
 * that also cancels the request; the user's own Stop still reads as a cancel.
 */
type AiModule = typeof import('../lib/ai');

const savedEnv = { ...process.env };
const savedFetch = global.fetch;
let fetchMock: jest.Mock;

/** A provider that never answers until its request is cancelled. */
function stalledFetch(_url: unknown, init: RequestInit = {}): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true });
  });
}

function loadAi(env: Record<string, string>): AiModule {
  process.env = { ...savedEnv, AI_REQUEST_TIMEOUT_MS: '50', GEMINI_RETRY_DELAY_MS: '0', ...env };
  let ai: AiModule | undefined;
  jest.isolateModules(() => { ai = jest.requireActual('../lib/ai'); });
  return ai as AiModule;
}

const ask = [{ role: 'user' as const, content: 'How do I add a product?' }];

beforeEach(() => {
  fetchMock = jest.fn(stalledFetch);
  global.fetch = fetchMock as unknown as typeof fetch;
});
afterAll(() => {
  global.fetch = savedFetch;
  process.env = savedEnv;
});

describe('AI time limit', () => {
  it.each([
    ['gemini', { AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'k' }],
    ['openai', { AI_PROVIDER: 'openai', OPENAI_API_KEY: 'k' }],
    ['anthropic', { AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'k' }],
  ])('a stalled %s chat fails with a clear error and cancels the request', async (_name, env) => {
    await expect(loadAi(env).chat(ask)).rejects.toThrow('AI provider did not answer within 0 s');
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.signal?.aborted).toBe(true);
  });

  it('covers streaming replies and one-off completions too', async () => {
    const ai = loadAi({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'k' });
    await expect(ai.chatStream(ask, {}, () => undefined)).rejects.toThrow('did not answer within');
    await expect(ai.complete('Write a product description')).rejects.toThrow('did not answer within');
  });

  it('reports the user\'s Stop as a cancel, not as a timeout', async () => {
    const ai = loadAi({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'k', AI_REQUEST_TIMEOUT_MS: '60000' });
    const stop = new AbortController();
    const pending = ai.chatStream(ask, { signal: stop.signal }, () => undefined);
    stop.abort();
    const err = await pending.catch((e: unknown) => e as Error);
    expect(String((err as Error).message)).not.toContain('did not answer within');
    expect(stop.signal.aborted).toBe(true);
  });
});
