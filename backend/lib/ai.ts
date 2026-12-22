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
import { captureServerError } from './sentry';

const PROVIDER = (process.env.AI_PROVIDER ?? 'openai').toLowerCase();

/** A provider's error answer. `status` decides whether the backup provider may take over. */
export class ProviderError extends Error {
  constructor(message: string, readonly status?: number) { super(message); this.name = 'ProviderError'; }
}

// gemini-1.5-flash was shut down by Google (requests now fail with "model not
// found"). This alias always points at the current stable Flash model.
const GEMINI_DEFAULT_MODEL = 'gemini-flash-latest';
// Fast, low-cost current Claude model; ANTHROPIC_MODEL overrides it.
const ANTHROPIC_DEFAULT_MODEL = 'claude-haiku-5-5';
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
  if (!res.ok) return failFromResponse(res, 'OpenAI');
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
  if (!res.ok) return failFromResponse(res, 'OpenAI');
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
// Gemini 3.x models think before answering, and that thinking counts toward
// maxOutputTokens ("including thought tokens"), so an 800-token answer could
// stop mid-sentence. In-app how-to answers need little reasoning: ask for the
// "low" thinking level (accepted by every current Flash and Flash-Lite model)
// and add headroom for it on top of the answer's own limit. Gemini 1.x/2.x
// models do not take thinkingLevel and are sent the request unchanged.
const GEMINI_THINKING_HEADROOM = 1024;

interface GeminiBody { generationConfig?: Record<string, unknown>; [key: string]: unknown }

export function geminiBodyFor(model: string, body: GeminiBody): GeminiBody {
  if (/^gemini-[12](\.|-)/.test(model)) return body;
  const config = { ...(body.generationConfig ?? {}) };
  if (typeof config.maxOutputTokens === 'number') config.maxOutputTokens += GEMINI_THINKING_HEADROOM;
  config.thinkingConfig = { thinkingLevel: 'low' };
  return { ...body, generationConfig: config };
}

async function geminiRequest(action: 'generateContent' | 'streamGenerateContent?alt=sse', body: GeminiBody, signal?: AbortSignal): Promise<Response> {
  const pauseMs = Number(process.env.GEMINI_RETRY_DELAY_MS ?? 700);
  let busy: Response | undefined;
  for (const model of geminiModels()) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (busy) { await busy.body?.cancel().catch(() => undefined); await wait(pauseMs, signal); }
      // The key goes in a header, never the URL: URLs end up in tracing spans,
      // proxy logs and error messages (audit NB-043).
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:${action}`,
        {
          method: 'POST',
          signal,
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY ?? '' },
          body: JSON.stringify(geminiBodyFor(model, body)),
        },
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
  if (!res.ok) return failFromResponse(res, 'Gemini');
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
  if (!res.ok) return failFromResponse(res, 'Gemini');
  const data = await res.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }>;
  };
  if (data.candidates?.[0]?.finishReason === 'MAX_TOKENS') logger.warn({ maxTokens }, 'Gemini answer hit the output limit');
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
      model: process.env.ANTHROPIC_MODEL || ANTHROPIC_DEFAULT_MODEL,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: messages.slice(-10),
    }),
  });
  if (!res.ok) return failFromResponse(res, 'Anthropic');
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
  throw new ProviderError(message, res.status);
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
      const candidate = (JSON.parse(data) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }> })
        .candidates?.[0];
      const text = (candidate?.content?.parts ?? []).map((p) => p.text ?? '').join('');
      if (text) { full += text; onDelta(text); }
      if (candidate?.finishReason === 'MAX_TOKENS') logger.warn({ maxTokens }, 'Gemini answer hit the output limit');
    } catch { /* ignore malformed lines */ }
  });
  return full.trim();
}

// Anthropic can accept a stream and then report an error event; map its types
// to the HTTP statuses the same failure would have had.
const ANTHROPIC_STREAM_ERROR_STATUS: Record<string, number> = { overloaded_error: 529, api_error: 500, rate_limit_error: 429 };

async function anthropicChatStream(messages: ChatMessage[], opts: StreamOptions, onDelta: (text: string) => void): Promise<string> {
  const { maxTokens = 300, systemPrompt, signal } = opts;
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY not set');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal,
    headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || ANTHROPIC_DEFAULT_MODEL,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: messages.slice(-10),
      stream: true,
    }),
  });
  if (!res.ok) return failFromResponse(res, 'Anthropic');
  let full = '';
  let streamError: string | null = null;
  let streamErrorType: string | undefined;
  await readSse(res, (data) => {
    try {
      const event = JSON.parse(data) as { type?: string; delta?: { type?: string; text?: string }; error?: { type?: string; message?: string } };
      if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta' && event.delta.text) {
        full += event.delta.text; onDelta(event.delta.text);
      } else if (event.type === 'error') {
        streamError = event.error?.message ?? 'Anthropic stream error';
        streamErrorType = event.error?.type;
      }
    } catch { /* ignore malformed lines */ }
  });
  if (streamError && !full) throw new ProviderError(streamError, ANTHROPIC_STREAM_ERROR_STATUS[streamErrorType ?? ''] ?? 400);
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
const API_KEY_ENV: Record<string, string> = { openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY', anthropic: 'ANTHROPIC_API_KEY' };
// Busy, overloaded or temporarily unavailable (Anthropic uses 529 for "overloaded").
// 429 also covers a monthly spend limit (Anthropic: rate_limit_error with
// error_code enforced_spend_limit_reached), and 402 is billing_error, the
// prepaid credit used up (DECISIONS 2026-12-22, "AI assistant provider"): users
// get the backup, and the switch is still reported to Sentry.
const FALLBACK_STATUSES = new Set([402, 408, 429, 500, 502, 503, 504, 529]);

/** The backup provider, when AI_FALLBACK_PROVIDER names a different one that has a key. */
function fallbackProvider(): string | null {
  const name = (process.env.AI_FALLBACK_PROVIDER ?? '').toLowerCase().trim();
  if (!name || name === 'none' || name === PROVIDER || !PROVIDERS[name]) return null;
  return process.env[API_KEY_ENV[name]] ? name : null;
}

/**
 * Only a busy or unreachable provider, or one whose spend limit or credit is
 * used up, hands over to the backup. A bad key, a
 * missing key or a bad request fails as before, so a broken setup is not
 * hidden behind the backup.
 */
function mayFallBack(err: unknown, primaryTimedOut: boolean): boolean {
  if (primaryTimedOut) return true;
  if (err instanceof ProviderError) return err.status === undefined || FALLBACK_STATUSES.has(err.status);
  return err instanceof TypeError; // fetch could not reach the provider
}

/**
 * Runs one answer with a time limit (AI_REQUEST_TIMEOUT_MS, default 45 s) that
 * covers every attempt, so a stalled provider ends with a clear error instead
 * of leaving the user waiting. With AI_FALLBACK_PROVIDER set, the main
 * provider gets just over half of that time; if it is busy, unreachable or too
 * slow, the backup answers with what is left. The caller's own signal (Stop,
 * page closed) cancels at once and is never reported as a timeout.
 */
async function answer<T>(outer: AbortSignal | undefined, run: (provider: string, signal: AbortSignal) => Promise<T>, canSwitch: () => boolean = () => true): Promise<T> {
  const ms = Number(process.env.AI_REQUEST_TIMEOUT_MS ?? 45_000);
  const deadline = AbortSignal.timeout(ms);
  const overall = outer ? AbortSignal.any([outer, deadline]) : deadline;
  const backup = fallbackProvider();
  const primaryDeadline = backup ? AbortSignal.timeout(Math.round(ms * 0.55)) : null;
  const timedOut = () => new Error(`AI provider did not answer within ${Math.round(ms / 1000)} s`);
  try {
    try {
      return await run(PROVIDER, primaryDeadline ? AbortSignal.any([overall, primaryDeadline]) : overall);
    } catch (err) {
      const primaryTimedOut = !!primaryDeadline?.aborted && !overall.aborted;
      if (!backup || overall.aborted || !canSwitch() || !mayFallBack(err, primaryTimedOut)) {
        throw primaryTimedOut ? timedOut() : err;
      }
      // Reported so a struggling main provider is visible even though users got an answer.
      captureServerError(err, undefined, { feature: 'ai', action: 'fallback', provider: PROVIDER, fallback: backup });
      logger.warn({ provider: PROVIDER, fallback: backup, err: (err as Error).message }, 'AI provider failed; using the backup provider');
      return await run(backup, overall);
    }
  } catch (err) {
    if (deadline.aborted && !outer?.aborted) throw timedOut();
    throw err;
  }
}

function providerImpl(name: string): ProviderImpl {
  if (PROVIDERS[name]) return PROVIDERS[name];
  logger.warn({ provider: name }, 'Unknown AI provider — falling back to openai');
  return PROVIDERS.openai;
}

export async function complete(prompt: string, opts: CompletionOptions = {}): Promise<string> {
  if (!isConfigured()) throw new Error('No AI provider configured. Add OPENAI_API_KEY, GEMINI_API_KEY, or ANTHROPIC_API_KEY to .env');
  logger.debug({ provider: PROVIDER, promptLength: prompt.length }, 'AI complete');
  return answer(opts.signal, (name, signal) => providerImpl(name).complete(prompt, { ...opts, signal }));
}

/** Send a chat conversation to the active AI provider. */
export async function chat(messages: ChatMessage[], opts: CompletionOptions = {}): Promise<string> {
  if (!isConfigured()) throw new Error('No AI provider configured');
  logger.debug({ provider: PROVIDER, messageCount: messages.length }, 'AI chat');
  return answer(opts.signal, (name, signal) => providerImpl(name).chat(messages, { ...opts, signal }));
}

/**
 * Stream a chat reply from the active AI provider; resolves with the full
 * text. The backup only takes over before the first words are sent: a reply
 * that already started is never mixed with a second provider's answer.
 */
export async function chatStream(messages: ChatMessage[], opts: StreamOptions, onDelta: (text: string) => void): Promise<string> {
  if (!isConfigured()) throw new Error('No AI provider configured');
  logger.debug({ provider: PROVIDER, messageCount: messages.length }, 'AI chat stream');
  let started = false;
  const forward = (text: string) => { started = true; onDelta(text); };
  return answer(
    opts.signal,
    (name, signal) => (STREAMERS[name] ?? STREAMERS.openai)(messages, { ...opts, signal }, forward),
    () => !started,
  );
}

module.exports = { complete, chat, chatStream, readSse, isConfigured, provider };
