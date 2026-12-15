/**
 * Gemini at busy times: Google answers 503 "This model is currently
 * experiencing high demand". One retry, then the fallback model; a bad key or
 * bad request fails at once (no retry, no fallback).
 */
type AiModule = typeof import('../lib/ai');

const BUSY = { error: { code: 503, message: 'This model is currently experiencing high demand. Please try again later.' } };
const OK = { candidates: [{ content: { parts: [{ text: 'Open Showroom Studio.' }] } }] };

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const savedEnv = { ...process.env };
const savedFetch = global.fetch;
let fetchMock: jest.Mock;

function loadAi(env: Record<string, string | undefined> = {}): AiModule {
  process.env = { ...savedEnv, AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'test-key', GEMINI_RETRY_DELAY_MS: '0', ...env };
  for (const [k, v] of Object.entries(env)) if (v === undefined) delete process.env[k];
  let ai: AiModule | undefined;
  jest.isolateModules(() => { ai = jest.requireActual('../lib/ai'); });
  return ai as AiModule;
}

const models = () => fetchMock.mock.calls.map(([url]) => /\/models\/([^:]+):/.exec(String(url))?.[1]);
const ask = [{ role: 'user' as const, content: 'How do I create a showroom?' }];

beforeEach(() => {
  fetchMock = jest.fn();
  global.fetch = fetchMock as unknown as typeof fetch;
});
afterAll(() => {
  global.fetch = savedFetch;
  process.env = savedEnv;
});

describe('Gemini busy handling', () => {
  it('retries the same model once when it is busy', async () => {
    fetchMock.mockResolvedValueOnce(json(503, BUSY)).mockResolvedValueOnce(json(200, OK));
    await expect(loadAi().chat(ask)).resolves.toBe('Open Showroom Studio.');
    expect(models()).toEqual(['gemini-flash-latest', 'gemini-flash-latest']);
  });

  it('falls back to gemini-flash-lite-latest when the main model stays busy', async () => {
    fetchMock
      .mockResolvedValueOnce(json(503, BUSY))
      .mockResolvedValueOnce(json(429, BUSY))
      .mockResolvedValueOnce(json(200, OK));
    await expect(loadAi().chat(ask)).resolves.toBe('Open Showroom Studio.');
    expect(models()).toEqual(['gemini-flash-latest', 'gemini-flash-latest', 'gemini-flash-lite-latest']);
  });

  it('does not retry or fall back on a bad key', async () => {
    fetchMock.mockResolvedValue(json(400, { error: { message: 'API key not valid. Please pass a valid API key.' } }));
    await expect(loadAi().chat(ask)).rejects.toThrow('API key not valid');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('gives up with Google\'s message after both models stay busy', async () => {
    fetchMock.mockImplementation(async () => json(503, BUSY));
    await expect(loadAi().chat(ask)).rejects.toThrow('high demand');
    expect(models()).toEqual(['gemini-flash-latest', 'gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-flash-lite-latest']);
  });

  it('honours GEMINI_FALLBACK_MODEL, including "none"', async () => {
    fetchMock.mockImplementation(async () => json(503, BUSY));
    await expect(loadAi({ GEMINI_FALLBACK_MODEL: 'none' }).chat(ask)).rejects.toThrow('high demand');
    expect(models()).toEqual(['gemini-flash-latest', 'gemini-flash-latest']);

    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(json(503, BUSY)).mockResolvedValueOnce(json(503, BUSY)).mockResolvedValueOnce(json(200, OK));
    await loadAi({ GEMINI_FALLBACK_MODEL: 'gemini-3.1-flash-lite' }).chat(ask);
    expect(models()[2]).toBe('gemini-3.1-flash-lite');
  });

  it('applies to streaming replies too', async () => {
    const sse = `data: ${JSON.stringify(OK)}\n\n`;
    fetchMock
      .mockResolvedValueOnce(json(503, BUSY))
      .mockResolvedValueOnce(json(503, BUSY))
      .mockResolvedValueOnce(new Response(sse, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }));
    const deltas: string[] = [];
    await expect(loadAi().chatStream(ask, {}, (t) => deltas.push(t))).resolves.toBe('Open Showroom Studio.');
    expect(deltas.join('')).toBe('Open Showroom Studio.');
    expect(String(fetchMock.mock.calls[2][0])).toMatch(/\/models\/gemini-flash-lite-latest:streamGenerateContent\?alt=sse$/);
  });

  it('sends the API key in the x-goog-api-key header, never in the URL (NB-043)', async () => {
    fetchMock.mockResolvedValueOnce(json(200, OK));
    await loadAi().chat(ask);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).not.toContain('key=');
    expect(url).not.toContain('test-key');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('test-key');
  });
});
