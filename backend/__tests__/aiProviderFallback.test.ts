/**
 * Claude as the main provider with Gemini as the backup (AI_FALLBACK_PROVIDER).
 * The backup answers only when the main provider is busy, unreachable or too
 * slow; a bad key or bad request fails as before, and a reply that already
 * started streaming is never mixed with a second provider's answer.
 */
type AiModule = typeof import('../lib/ai');

const captureServerError = jest.fn();
jest.mock('../lib/sentry', () => ({ captureServerError: (...args: unknown[]) => captureServerError(...args) }));

const CLAUDE = 'https://api.anthropic.com/v1/messages';
const OVERLOADED = { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } };
const GEMINI_OK = { candidates: [{ content: { parts: [{ text: 'Answer from Gemini.' }] } }] };
const CLAUDE_OK = { content: [{ text: 'Answer from Claude.' }] };

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}
function sse(lines: string[]): Response {
  return new Response(lines.map((l) => `data: ${l}\n\n`).join(''), { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}
const claudeDelta = (text: string) => JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } });

const savedEnv = { ...process.env };
const savedFetch = global.fetch;
let fetchMock: jest.Mock;

function loadAi(env: Record<string, string | undefined> = {}): AiModule {
  process.env = {
    ...savedEnv,
    AI_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'claude-key',
    AI_FALLBACK_PROVIDER: 'gemini', GEMINI_API_KEY: 'gemini-key',
    GEMINI_RETRY_DELAY_MS: '0', AI_REQUEST_TIMEOUT_MS: '2000',
    ...env,
  };
  for (const [k, v] of Object.entries(env)) if (v === undefined) delete process.env[k];
  let ai: AiModule | undefined;
  jest.isolateModules(() => { ai = jest.requireActual('../lib/ai'); });
  return ai as AiModule;
}

const hosts = () => fetchMock.mock.calls.map(([url]) => new URL(String(url)).host);
const ask = [{ role: 'user' as const, content: 'How do I add a product?' }];

beforeEach(() => {
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
  captureServerError.mockReset();
});
afterAll(() => {
  global.fetch = savedFetch;
  process.env = savedEnv;
});

describe('Claude first, Gemini as backup', () => {
  it('uses Claude (claude-haiku-5-5 by default) when it answers', async () => {
    fetchMock.mockResolvedValueOnce(json(200, CLAUDE_OK));
    await expect(loadAi().chat(ask)).resolves.toBe('Answer from Claude.');
    expect(String(fetchMock.mock.calls[0][0])).toBe(CLAUDE);
    expect(JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body)).model).toBe('claude-haiku-5-5');
    expect(captureServerError).not.toHaveBeenCalled();
  });

  it('hands over to Gemini when Claude is overloaded, and reports the switch', async () => {
    fetchMock.mockResolvedValueOnce(json(529, OVERLOADED)).mockResolvedValueOnce(json(200, GEMINI_OK));
    await expect(loadAi().chat(ask)).resolves.toBe('Answer from Gemini.');
    expect(hosts()).toEqual(['api.anthropic.com', 'generativelanguage.googleapis.com']);
    expect(captureServerError).toHaveBeenCalledWith(expect.any(Error), undefined,
      expect.objectContaining({ action: 'fallback', provider: 'anthropic', fallback: 'gemini' }));
  });

  it('hands over when Claude cannot be reached', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed')).mockResolvedValueOnce(json(200, GEMINI_OK));
    await expect(loadAi().chat(ask)).resolves.toBe('Answer from Gemini.');
  });

  it('hands over when Claude is too slow, within the same overall time limit', async () => {
    fetchMock
      .mockImplementationOnce((_url: unknown, init: RequestInit) => new Promise((_r, reject) => {
        init.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true });
      }))
      .mockResolvedValueOnce(json(200, GEMINI_OK));
    await expect(loadAi({ AI_REQUEST_TIMEOUT_MS: '200' }).chat(ask)).resolves.toBe('Answer from Gemini.');
  });

  it.each([
    ['the monthly spend limit is reached', 429, { type: 'error', error: { type: 'rate_limit_error', message: 'Spend limit reached', details: { error_code: 'enforced_spend_limit_reached' } } }],
    ['the prepaid credit is used up', 402, { type: 'error', error: { type: 'billing_error', message: 'Your credit balance is too low' } }],
  ])('hands over to Gemini when %s, and reports the switch', async (_why, status, body) => {
    fetchMock.mockResolvedValueOnce(json(status, body)).mockResolvedValueOnce(json(200, GEMINI_OK));
    await expect(loadAi().chat(ask)).resolves.toBe('Answer from Gemini.');
    expect(hosts()).toEqual(['api.anthropic.com', 'generativelanguage.googleapis.com']);
    expect(captureServerError).toHaveBeenCalledWith(expect.any(Error), undefined,
      expect.objectContaining({ action: 'fallback', provider: 'anthropic', fallback: 'gemini' }));
  });

  it('does not hide a bad Claude key behind the backup', async () => {
    fetchMock.mockResolvedValueOnce(json(401, { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }));
    await expect(loadAi().chat(ask)).rejects.toThrow('invalid x-api-key');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not hide a missing Claude key behind the backup', async () => {
    await expect(loadAi({ ANTHROPIC_API_KEY: undefined }).chat(ask)).rejects.toThrow('ANTHROPIC_API_KEY not set');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('has no backup unless AI_FALLBACK_PROVIDER names a provider with a key', async () => {
    fetchMock.mockImplementation(async () => json(529, OVERLOADED));
    await expect(loadAi({ AI_FALLBACK_PROVIDER: undefined }).chat(ask)).rejects.toThrow('Overloaded');
    await expect(loadAi({ GEMINI_API_KEY: undefined }).chat(ask)).rejects.toThrow('Overloaded');
    expect(hosts().every((h) => h === 'api.anthropic.com')).toBe(true);
  });

  it('streams from Gemini when Claude reports overload before any text', async () => {
    fetchMock
      .mockResolvedValueOnce(sse([JSON.stringify(OVERLOADED)]))
      .mockResolvedValueOnce(sse([JSON.stringify(GEMINI_OK)]));
    const deltas: string[] = [];
    await expect(loadAi().chatStream(ask, {}, (t) => deltas.push(t))).resolves.toBe('Answer from Gemini.');
    expect(deltas.join('')).toBe('Answer from Gemini.');
  });

  it('never mixes two answers once Claude has started streaming', async () => {
    // First read: one piece of text. Second read: the connection drops.
    let sent = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent) { controller.error(new TypeError('terminated')); return; }
        sent = true;
        controller.enqueue(new TextEncoder().encode(`data: ${claudeDelta('Open Marketplace')}\n\n`));
      },
    });
    fetchMock.mockResolvedValueOnce(new Response(body, { status: 200 }));
    const deltas: string[] = [];
    await expect(loadAi().chatStream(ask, {}, (t) => deltas.push(t))).rejects.toThrow('terminated');
    expect(deltas).toEqual(['Open Marketplace']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
