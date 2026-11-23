/**
 * Live, 23 Nov: an assistant answer stopped mid-sentence ("4. Save your").
 * Gemini 3.x thinking counts toward maxOutputTokens, so requests ask for the
 * "low" thinking level and add headroom on top of the answer's own limit.
 * Gemini 1.x/2.x models do not accept thinkingLevel and are left unchanged.
 */
type AiModule = typeof import('../lib/ai');

const OK = { candidates: [{ content: { parts: [{ text: 'Open Showroom Studio.' }] }, finishReason: 'STOP' }] };
const savedEnv = { ...process.env };
const savedFetch = global.fetch;
let fetchMock: jest.Mock;

function loadAi(env: Record<string, string> = {}): AiModule {
  process.env = { ...savedEnv, AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'k', GEMINI_RETRY_DELAY_MS: '0', ...env };
  let ai: AiModule | undefined;
  jest.isolateModules(() => { ai = jest.requireActual('../lib/ai'); });
  return ai as AiModule;
}
const sent = (call = 0) => JSON.parse(String((fetchMock.mock.calls[call][1] as RequestInit).body)) as {
  generationConfig?: { maxOutputTokens?: number; thinkingConfig?: { thinkingLevel?: string } };
};
const ask = [{ role: 'user' as const, content: 'How do I edit a showroom?' }];

beforeEach(() => {
  fetchMock = jest.fn(async () => new Response(JSON.stringify(OK), { status: 200 }));
  global.fetch = fetchMock as unknown as typeof fetch;
});
afterAll(() => {
  global.fetch = savedFetch;
  process.env = savedEnv;
});

describe('Gemini thinking budget', () => {
  it('asks the default model for low thinking and keeps the full answer length', async () => {
    await loadAi().chat(ask, { maxTokens: 800 });
    expect(sent().generationConfig).toMatchObject({ maxOutputTokens: 800 + 1024, thinkingConfig: { thinkingLevel: 'low' } });
  });

  it('does the same for streamed replies and for the fallback model', async () => {
    fetchMock
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValueOnce(new Response(`data: ${JSON.stringify(OK)}\n\n`, { status: 200 }));
    await loadAi().chatStream(ask, { maxTokens: 800 }, () => undefined);
    expect(String(fetchMock.mock.calls[2][0])).toContain('/models/gemini-flash-lite-latest:');
    expect(sent(2).generationConfig).toMatchObject({ maxOutputTokens: 1824, thinkingConfig: { thinkingLevel: 'low' } });
  });

  it('leaves Gemini 1.x/2.x requests unchanged (they do not accept thinkingLevel)', async () => {
    await loadAi({ GEMINI_MODEL: 'gemini-2.5-flash', GEMINI_FALLBACK_MODEL: 'none' }).chat(ask, { maxTokens: 800 });
    expect(sent().generationConfig).toEqual({ maxOutputTokens: 800, temperature: 0.7 });
  });

  it('gives one-off completions (product descriptions) low thinking as well', async () => {
    await loadAi().complete('Write a description for: Red onions');
    expect(sent().generationConfig).toEqual({ thinkingConfig: { thinkingLevel: 'low' } });
  });
});
