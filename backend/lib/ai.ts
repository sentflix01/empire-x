/**
 * lib/ai.ts — AI abstraction layer
 *
 * Unified interface over OpenAI, Google Gemini, and Anthropic Claude.
 * Switch providers via AI_PROVIDER env var — no code changes needed.
 *
 * Usage:
 *   import { complete, chat } from './lib/ai';
 *   const text = await complete('Write a product description for...');
 *   const reply = await chat([{ role: 'user', content: 'Hello' }]);
 */
import logger from './logger';

const PROVIDER = (process.env.AI_PROVIDER ?? 'openai').toLowerCase();

// gemini-1.5-flash was shut down by Google (requests now fail with "model not
// found"). This alias always points at the current stable Flash model.
const GEMINI_DEFAULT_MODEL = 'gemini-flash-latest';
// Used when the main model is overloaded. Google answers "This model is
// currently experiencing high demand" (HTTP 503) or 429 at busy times; the
// lighter Flash-Lite model usually still has capacity. GEMINI_FALLBACK_MODEL
// overrides it, or "none" turns the fallback off.
const GEMINI_FALLBACK_DEFAULT = 'gemini-flash-lite-latest';
const GEMINI_BUSY_STATUSES = new Set([429, 500, 503, 504]);

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface CompletionOptions {
  maxTokens?: number;
  temperature?: number;
  systemPrompt?: string;
  /** Cancels the provider request (user pressed Stop, or the time limit). */
  signal?: AbortSignal;
}

type ProviderImpl = {
  complete: (prompt: string, opts?: CompletionOptions) => Promise<string>;
  chat: (messages: ChatMessage[], opts?: CompletionOptions) => Promise<string>;
};

// ── OpenAI ────────────────────────────────────────────────────────────────────

async function openaiComplete(prompt: string, opts: CompletionOptions = {}): Promise<string> {
  const { maxTokens = 150, temperature = 0.7 } = opts;
  if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY not set');
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    signal: opts.signal,
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL ?? 'gpt-3.5-turbo',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: maxTokens,
      temperature,
    }),
  });
  if (!res.ok) {
    const e = await res.json() as { error?: { message?: string } };
    throw new Error(e.error?.message ?? 'OpenAI error');
  }
  const data = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content?.trim() ?? '';
}

async function openaiChat(messages: ChatMessage[], opts: CompletionOptions = {}): Promise<string> {
  const { maxTokens = 300, temperature = 0.7, systemPrompt } = opts;
  if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY not set');
  const recentMessages = messages.slice(-10);
  const allMessages = systemPrompt
    ? [{ role: 'system' as const, content: systemPrompt }, ...recentMessages]
    : recentMessages;
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    signal: opts.signal,
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL ?? 'gpt-3.5-turbo',
      messages: allMessages,
      max_tokens: maxTokens,
      temperature,
    }),
  });
  if (!res.ok) {
    const e = await res.json() as { error?: { message?: string } };
    throw new Error(e.error?.message ?? 'OpenAI error');
  }
  const data = await res.json() as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content?.trim() ?? '';
}

// ── Google Gemini ─────────────────────────────────────────────────────────────

function geminiModels(): string[] {
  const primary = process.env.GEMINI_MODEL || GEMINI_DEFAULT_MODEL;
  const fallback = process.env.GEMINI_FALLBACK_MODEL ?? GEMINI_FALLBACK_DEFAULT;
  return fallback && fallback !== 'none' && fallback !== primary ? [primary, fallback] : [primary];
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(signal.reason ?? new Error('Aborted')); return; }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason ?? new Error('Aborted')); }, { once: true });
  });
}

/**
 * POST to Gemini. A busy answer (429/5xx) is retried once after a short pause,
 * then the fallback model gets the same two tries. Any other answer, including
 * a bad key or a bad request, is returned at once. The caller reads the
 * response (or its error) as before.
 */
async function geminiRequest(action: 'generateContent' | 'streamGenerateContent?alt=sse', body: unknown, signal?: AbortSignal): Promise<Response> {
  const pauseMs = Number(process.env.GEMINI_RETRY_DELAY_MS ?? 700);
  let busy: Response | undefined;
  for (const model of geminiModels()) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (busy) { await busy.body?.cancel().catch(() => undefined); await wait(pauseMs, signal); }
      const separator = action.includes('?') ? '&' : '?';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:${action}${separator}key=${process.env.GEMINI_API_KEY}`,
        { method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
      );
      if (res.ok || !GEMINI_BUSY_STATUSES.has(res.status)) return res;
      busy = res;
    }
  }
  return busy as Response;
}

async function geminiComplete(prompt: string, _opts: CompletionOptions = {}): Promise<string> {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY not set');
  const res = await geminiRequest('generateContent', { contents: [{ parts: [{ text: prompt }] }] }, _opts.signal);
  if (!res.ok) {
    const e = await res.json() as { error?: { message?: string } };
    throw new Error(e.error?.message ?? 'Gemini error');
  }
  const data = await res.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
}

async function geminiChat(messages: ChatMessage[], opts: CompletionOptions = {}): Promise<string> {
  const { maxTokens = 300, temperature = 0.7, systemPrompt } = opts;
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY not set');

  const recentMessages = messages.slice(-10);
  if (recentMessages[0]?.role === 'assistant') recentMessages.shift();
  if (!recentMessages.length) throw new Error('A user message is required');

  const res = await geminiRequest('generateContent', {
    ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
    contents: recentMessages.map((message) => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.content }],
    })),
    generationConfig: { maxOutputTokens: maxTokens, temperature },
  }, opts.signal);
  if (!res.ok) {
    const e = await res.json() as { error?: { message?: string } };
    throw new Error(e.error?.message ?? 'Gemini error');
  }
  const data = await res.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('').trim() ?? '';
}

// ── Anthropic Claude ──────────────────────────────────────────────────────────

async function anthropicChat(messages: ChatMessage[], opts: CompletionOptions = {}): Promise<string> {
  const { maxTokens = 300, systemPrompt } = opts;
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY not set');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal: opts.signal,
    headers: {
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL ?? 'claude-3-haiku-20240307',
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: messages.slice(-10),
    }),
  });
  if (!res.ok) {
    const e = await res.json() as { error?: { message?: string } };
    throw new Error(e.error?.message ?? 'Anthropic error');
  }
  const data = await res.json() as { content?: Array<{ text?: string }> };
  return data.content?.[0]?.text?.trim() ?? '';
}

// ── Streaming ─────────────────────────────────────────────────────────────────
// Each provider streams Server-Sent Events. `onDelta` receives text as it
// arrives; the promise resolves with the full text. Aborting `signal` stops
// the upstream request (for example when the user presses Stop).

export type StreamOptions = CompletionOptions;

/** Calls onData with the `data:` payload of each SSE event in a fetch body. */
export async function readSse(res: Response, onData: (data: string) => void): Promise<void> {
  if (!res.body) throw new Error('Streaming response has no body');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const dispatch = (event: string) => {
    const data = event.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).replace(/^ /, '')).join('\n');
    if (data) onData(data);
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n?/g, '\n');
    let at: number;
    while ((at = buffer.indexOf('\n\n')) >= 0) {
      dispatch(buffer.slice(0, at));
      buffer = buffer.slice(at + 2);
    }
  }
  buffer += decoder.decode();
  if (buffer.trim()) dispatch(buffer);
}

async function failFromResponse(res: Response, provider: string): Promise<never> {
  let message = `${provider} error (HTTP ${res.status})`;
  try {
    const e = await res.json() as { error?: { message?: string } };
    if (e.error?.message) message = e.error.message;
  } catch { /* non-JSON error body */ }
  throw new Error(message);
}

async function openaiChatStream(messages: ChatMessage[], opts: StreamOptions, onDelta: (text: string) => void): Promise<string> {
  const { maxTokens = 300, temperature = 0.7, systemPrompt, signal } = opts;
  if (!process.env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY not set');
  const recent = messages.slice(-10);
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    signal,
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL ?? 'gpt-3.5-turbo',
      messages: systemPrompt ? [{ role: 'system', content: systemPrompt }, ...recent] : recent,
      max_tokens: maxTokens,
      temperature,
      stream: true,
    }),
  });
  if (!res.ok) return failFromResponse(res, 'OpenAI');
  let full = '';
  await readSse(res, (data) => {
    if (data === '[DONE]') return;
    try {
      const text = (JSON.parse(data) as { choices?: Array<{ delta?: { content?: string } }> }).choices?.[0]?.delta?.content;
      if (text) { full += text; onDelta(text); }
    } catch { /* ignore keep-alive or malformed lines */ }
  });
  return full.trim();
}

async function geminiChatStream(messages: ChatMessage[], opts: StreamOptions, onDelta: (text: string) => void): Promise<string> {
  const { maxTokens = 300, temperature = 0.7, systemPrompt, signal } = opts;
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY not set');
  const recent = messages.slice(-10);
  if (recent[0]?.role === 'assistant') recent.shift();
  if (!recent.length) throw new Error('A user message is required');
  const res = await geminiRequest('streamGenerateContent?alt=sse', {
    ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
    contents: recent.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
    generationConfig: { maxOutputTokens: maxTokens, temperature },
  }, signal);
  if (!res.ok) return failFromResponse(res, 'Gemini');
  let full = '';
  await readSse(res, (data) => {
    try {
      const parts = (JSON.parse(data) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> })
        .candidates?.[0]?.content?.parts ?? [];
      const text = parts.map((p) => p.text ?? '').join('');
      if (text) { full += text; onDelta(text); }
    } catch { /* ignore malformed lines */ }
  });
  return full.trim();
}

async function anthropicChatStream(messages: ChatMessage[], opts: StreamOptions, onDelta: (text: string) => void): Promise<string> {
  const { maxTokens = 300, systemPrompt, signal } = opts;
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY not set');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal,
    headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL ?? 'claude-3-haiku-20240307',
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: messages.slice(-10),
      stream: true,
    }),
  });
  if (!res.ok) return failFromResponse(res, 'Anthropic');
  let full = '';
  let streamError: string | null = null;
  await readSse(res, (data) => {
    try {
      const event = JSON.parse(data) as { type?: string; delta?: { type?: string; text?: string }; error?: { message?: string } };
      if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta' && event.delta.text) {
        full += event.delta.text; onDelta(event.delta.text);
      } else if (event.type === 'error') {
        streamError = event.error?.message ?? 'Anthropic stream error';
      }
    } catch { /* ignore malformed lines */ }
  });
  if (streamError && !full) throw new Error(streamError);
  return full.trim();
}

const STREAMERS: Record<string, (m: ChatMessage[], o: StreamOptions, d: (t: string) => void) => Promise<string>> = {
  openai: openaiChatStream,
  gemini: geminiChatStream,
  anthropic: anthropicChatStream,
};

// ── Provider router ───────────────────────────────────────────────────────────

const PROVIDERS: Record<string, ProviderImpl> = {
  openai:    { complete: openaiComplete,   chat: openaiChat    },
  gemini:    { complete: geminiComplete,   chat: geminiChat    },
// eslint-disable-next-line @typescript-eslint/no-explicit-any
  anthropic: { complete: anthropicChat as any,    chat: anthropicChat    },
};

function getProvider(): ProviderImpl {
  const provider = PROVIDERS[PROVIDER];
  if (!provider) {
    logger.warn({ provider: PROVIDER }, 'Unknown AI provider — falling back to openai');
    return PROVIDERS['openai'];
  }
  return provider;
}

/** Returns true when at least one provider API key is configured. */
export function isConfigured(): boolean {
  return !!(
    process.env.OPENAI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.ANTHROPIC_API_KEY
  );
}

/** Active provider name (for health check). */
export const provider: string = PROVIDER;

/** Generate a text completion from the active AI provider. */
/**
 * Every provider call has a time limit (AI_REQUEST_TIMEOUT_MS, default 45 s,
 * covering retries and fallbacks). A stalled provider then fails with a clear
 * error instead of leaving the user waiting forever. The caller's own signal
 * (Stop, page closed) still cancels at once and is reported as an abort.
 */
async function withTimeLimit<T>(outer: AbortSignal | undefined, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const ms = Number(process.env.AI_REQUEST_TIMEOUT_MS ?? 45_000);
  const deadline = AbortSignal.timeout(ms);
  const signal = outer ? AbortSignal.any([outer, deadline]) : deadline;
  try {
    return await run(signal);
  } catch (err) {
    if (deadline.aborted && !outer?.aborted) throw new Error(`AI provider did not answer within ${Math.round(ms / 1000)} s`);
    throw err;
  }
}

export async function complete(prompt: string, opts: CompletionOptions = {}): Promise<string> {
  if (!isConfigured()) throw new Error('No AI provider configured. Add OPENAI_API_KEY, GEMINI_API_KEY, or ANTHROPIC_API_KEY to .env');
  logger.debug({ provider: PROVIDER, promptLength: prompt.length }, 'AI complete');
  return withTimeLimit(opts.signal, (signal) => getProvider().complete(prompt, { ...opts, signal }));
}

/** Send a chat conversation to the active AI provider. */
export async function chat(messages: ChatMessage[], opts: CompletionOptions = {}): Promise<string> {
  if (!isConfigured()) throw new Error('No AI provider configured');
  logger.debug({ provider: PROVIDER, messageCount: messages.length }, 'AI chat');
  return withTimeLimit(opts.signal, (signal) => getProvider().chat(messages, { ...opts, signal }));
}

/** Stream a chat reply from the active AI provider; resolves with the full text. */
export async function chatStream(messages: ChatMessage[], opts: StreamOptions, onDelta: (text: string) => void): Promise<string> {
  if (!isConfigured()) throw new Error('No AI provider configured');
  logger.debug({ provider: PROVIDER, messageCount: messages.length }, 'AI chat stream');
  return withTimeLimit(opts.signal, (signal) => (STREAMERS[PROVIDER] ?? STREAMERS.openai)(messages, { ...opts, signal }, onDelta));
}

module.exports = { complete, chat, chatStream, readSse, isConfigured, provider };
