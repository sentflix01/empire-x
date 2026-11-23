import { createFollowUpStreamFilter } from '../lib/aiChatFormat';
import { readSse } from '../lib/ai';

// Streaming building blocks: the FOLLOW_UPS line never reaches the screen and
// SSE parsing survives events split across network chunks.

function collect(chunks: string[]): string {
  let out = '';
  const filter = createFollowUpStreamFilter((t) => { out += t; });
  chunks.forEach((c) => filter.push(c));
  filter.end();
  return out;
}

describe('createFollowUpStreamFilter', () => {
  it('passes normal text through and drops the FOLLOW_UPS line, even when split', () => {
    expect(collect(['You sold **3** ', 'items.\n\nFOL', 'LOW_UPS: A | B'])).toBe('You sold **3** items.\n\n');
    expect(collect(['Find ', 'more in Orders.'])).toBe('Find more in Orders.');
    expect(collect(['Done.\n**Follow', ' ups:** a | b'])).toBe('Done.\n');
  });

  it('does not delay text that only starts like the marker', () => {
    let out = '';
    const filter = createFollowUpStreamFilter((t) => { out += t; });
    filter.push('Fo');
    expect(out).toBe('');
    filter.push('r your shop');
    expect(out).toBe('For your shop');
  });
});

describe('readSse', () => {
  it('reassembles events split across network chunks', async () => {
    const encoder = new TextEncoder();
    const parts = ['data: {"a":', '1}\n\ndata: [DO', 'NE]\n\n'];
    const body = new ReadableStream({ start(c) { parts.forEach((p) => c.enqueue(encoder.encode(p))); c.close(); } });
    const seen: string[] = [];
    await readSse(new Response(body), (d) => seen.push(d));
    expect(seen).toEqual(['{"a":1}', '[DONE]']);
  });
});
