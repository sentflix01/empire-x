import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

// Streaming replies: words appear as they arrive, the final `done` event
// adds sources and follow-ups, and a server without streaming falls back to
// the regular POST /api/ai/chat.

const apiFetch = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn(), post: (...a: unknown[]) => post(...a) }, apiFetch: (...a: unknown[]) => apiFetch(...a) }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', is_demo: false } }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }) }));

import AiAssistant from '@/components/AiAssistant';
import { parseSseEvents } from '@/lib/ai/streamChat';

function sseResponse(events: Array<[string, unknown]>, split = 7): Response {
  const text = events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join('');
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    start(controller) {
      for (let i = 0; i < text.length; i += split) controller.enqueue(encoder.encode(text.slice(i, i + split)));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}

async function ask(question: string) {
  render(<AiAssistant />);
  fireEvent.click(screen.getByRole('button', { name: 'ai.title' }));
  const input = await screen.findByRole('textbox', { name: 'ai.placeholder' });
  fireEvent.change(input, { target: { value: question } });
  fireEvent.keyDown(input, { key: 'Enter' });
}

describe('AI assistant streaming', () => {
  beforeEach(() => {
    localStorage.clear();
    apiFetch.mockReset();
    post.mockReset();
    Element.prototype.scrollIntoView = vi.fn();
  });
  afterEach(() => cleanup());

  it('renders streamed text, then sources and follow-up chips', async () => {
    apiFetch.mockResolvedValue(sseResponse([
      ['delta', { text: 'You sold **3** ' }],
      ['delta', { text: '[Red onions](/products/p1).' }],
      ['done', { reply: 'You sold **3** [Red onions](/products/p1).', suggestions: ['Restock?'], sources: [{ label: 'Red onions', href: '/products/p1', kind: 'product' }] }],
    ]));
    await ask('How are my sales?');
    expect(await screen.findByText('3')).toBeTruthy();
    expect(apiFetch).toHaveBeenCalledWith('/api/ai/chat/stream', expect.objectContaining({ method: 'POST' }));
    expect(await screen.findByRole('button', { name: /Restock\?/ })).toBeTruthy();
    expect(screen.getAllByRole('link', { name: 'Red onions' }).length).toBeGreaterThanOrEqual(1);
    expect(post).not.toHaveBeenCalled();
    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem('nodbusiness_ai_history:u1:real') || '[]');
      expect(saved.at(-1)).toMatchObject({ role: 'assistant', content: 'You sold **3** [Red onions](/products/p1).' });
      expect(saved.at(-1).streaming).toBeUndefined();
    });
  });

  it('falls back to the regular request when streaming is unavailable', async () => {
    apiFetch.mockResolvedValue(new Response('{"error":"Not found"}', { status: 404, headers: { 'Content-Type': 'application/json' } }));
    post.mockResolvedValue({ data: { reply: 'Fallback answer', suggestions: [], sources: [] } });
    await ask('Hello');
    expect(await screen.findByText('Fallback answer')).toBeTruthy();
    expect(post).toHaveBeenCalledWith('/api/ai/chat', expect.objectContaining({ messages: [{ role: 'user', content: 'Hello' }] }));
  });

  it('says why when the number of AI requests is used up', async () => {
    const error = 'You have used your 20 AI requests for this month. They start again on the 1st.';
    apiFetch.mockResolvedValue(new Response(JSON.stringify({ error }), { status: 429, headers: { 'Content-Type': 'application/json' } }));
    post.mockRejectedValue({ error, code: 'AI_MONTHLY_LIMIT', status: 429 });
    await ask('Hello');
    expect(await screen.findByText(error)).toBeTruthy();
    expect(screen.queryByText(/ai\.apiFallback/)).toBeNull();
  });

  it('keeps what arrived and adds a notice when the stream fails midway', async () => {
    apiFetch.mockResolvedValue(sseResponse([['delta', { text: 'Partial answer' }], ['error', { error: 'x', code: 'AI_PROVIDER_ERROR' }]]));
    await ask('Hi');
    expect(await screen.findByText(/Partial answer/)).toBeTruthy();
    expect(await screen.findByText(/ai\.apiFallback/)).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  it('shows the notice at once, without asking again, when the server reports a provider error', async () => {
    apiFetch.mockResolvedValue(sseResponse([['error', { error: 'x', code: 'AI_PROVIDER_ERROR' }]]));
    await ask('Hi');
    expect(await screen.findByText(/ai\.apiFallback/)).toBeTruthy();
    // Re-sending to /api/ai/chat would only repeat the same failing wait.
    expect(post).not.toHaveBeenCalled();
  });
});

describe('parseSseEvents', () => {
  it('returns complete events and keeps the partial rest', () => {
    const { events, rest } = parseSseEvents('event: delta\ndata: {"text":"a"}\n\nevent: do');
    expect(events).toEqual([{ event: 'delta', data: '{"text":"a"}' }]);
    expect(rest).toBe('event: do');
  });
});
