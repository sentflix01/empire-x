/**
 * Streams an AI guide reply from POST /api/ai/chat/stream (Server-Sent Events).
 * See backend/routes/ai.ts for the event contract: `delta` (text pieces),
 * `done` (final reply, suggestions, sources) and `error`.
 *
 * Throws StreamUnavailableError when nothing was streamed and the caller should
 * fall back to the non-streaming POST /api/ai/chat (older server, proxy that
 * buffers, 401 that needs the Axios refresh flow, network error).
 */
import { apiFetch } from '@/lib/api/client';

export interface StreamSource { label: string; href: string; kind: 'product' | 'business' | 'site' | 'order' | 'page' }
export interface StreamResult { reply: string; suggestions: string[]; sources: StreamSource[] }

export class StreamUnavailableError extends Error {
  constructor(message: string, readonly status?: number) { super(message); this.name = 'StreamUnavailableError'; }
}

/** The provider failed after the stream began; `partial` is what already arrived. */
export class StreamFailedError extends Error {
  constructor(message: string, readonly partial: string) { super(message); this.name = 'StreamFailedError'; }
}

export interface StreamHandlers {
  onDelta: (text: string) => void;
  signal?: AbortSignal;
}

/** Splits an SSE buffer into complete events; returns the leftover partial text. */
export function parseSseEvents(buffer: string): { events: Array<{ event: string; data: string }>; rest: string } {
  const events: Array<{ event: string; data: string }> = [];
  const normalized = buffer.replace(/\r\n?/g, '\n');
  const blocks = normalized.split('\n\n');
  const rest = blocks.pop() ?? '';
  for (const block of blocks) {
    let event = 'message';
    const data: string[] = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
    }
    if (data.length) events.push({ event, data: data.join('\n') });
  }
  return { events, rest };
}

export async function streamAiChat(body: unknown, { onDelta, signal }: StreamHandlers): Promise<StreamResult> {
  let res: Response;
  try {
    res = await apiFetch('/api/ai/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new StreamUnavailableError('Network error');
  }
  if (!res.ok || !res.body || !(res.headers.get('content-type') ?? '').includes('text/event-stream')) {
    throw new StreamUnavailableError(`Stream not available (HTTP ${res.status})`, res.status);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let partial = '';
  let result: StreamResult | null = null;

  const handle = ({ event, data }: { event: string; data: string }) => {
    let payload: Record<string, unknown>;
    try { payload = JSON.parse(data) as Record<string, unknown>; } catch { return; }
    if (event === 'delta' && typeof payload.text === 'string') {
      partial += payload.text;
      onDelta(payload.text);
    } else if (event === 'done') {
      result = {
        reply: typeof payload.reply === 'string' ? payload.reply : partial,
        suggestions: Array.isArray(payload.suggestions) ? (payload.suggestions as string[]).slice(0, 3) : [],
        sources: Array.isArray(payload.sources) ? (payload.sources as StreamSource[]).slice(0, 6) : [],
      };
    } else if (event === 'error') {
      throw new StreamFailedError(typeof payload.error === 'string' ? payload.error : 'AI error', partial);
    }
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parsed = parseSseEvents(buffer);
    buffer = parsed.rest;
    parsed.events.forEach(handle);
  }
  parseSseEvents(`${buffer}${decoder.decode()}\n\n`).events.forEach(handle);

  if (result) return result;
  if (!partial) throw new StreamUnavailableError('Stream ended without a reply');
  throw new StreamFailedError('Stream ended early', partial);
}
