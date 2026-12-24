import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearPendingMessages, enqueuePendingMessage, getAllPendingMessages, getPendingMessages, removePendingMessage,
} from '@/lib/messageSendQueue';
import { clearUserLocalData } from '@/lib/clearUserLocalData';

// F-069: on a shared device, one person's queued messages must never reach, or
// be sent by, the next person who signs in. jsdom has no IndexedDB, so this is
// the small part of it the queue uses.
type Row = { id: string };
const rows = new Map<string, Row>();
const answer = <T>(result: T) => {
  const request = { result, onsuccess: null as null | ((e: unknown) => void) };
  queueMicrotask(() => request.onsuccess?.({ target: request }));
  return request;
};
const store = {
  add: (r: Row) => { rows.set(r.id, r); return answer(r.id); },
  getAll: () => answer([...rows.values()]),
  delete: (id: string) => { rows.delete(id); return answer(undefined); },
  clear: () => { rows.clear(); return answer(undefined); },
};
beforeEach(() => {
  rows.clear();
  vi.stubGlobal('indexedDB', { open: () => answer({ transaction: () => ({ objectStore: () => store }) }) });
});
afterEach(() => { vi.unstubAllGlobals(); });

const message = (userId: string | undefined, content: string, at = '2026-12-22T08:00:00Z') => ({ userId, conversationId: 'c1', content, type: 'text', replyToId: null, createdAt: at });

describe('offline message queue', () => {
  it('gives a person only their own messages, oldest first', async () => {
    await enqueuePendingMessage(message('abebe', 'second', '2026-12-22T09:00:00Z'));
    await enqueuePendingMessage(message('abebe', 'first'));
    await enqueuePendingMessage(message('sara', 'hers'));
    await enqueuePendingMessage(message(undefined, 'queued before owners were recorded'));
    expect((await getAllPendingMessages('abebe')).map((m) => m.content)).toEqual(['first', 'second']);
    expect((await getPendingMessages('c1', 'sara')).map((m) => m.content)).toEqual(['hers']);
    expect(await getAllPendingMessages(null)).toEqual([]);
  });

  it('is emptied by signing out', async () => {
    await enqueuePendingMessage(message('abebe', 'private'));
    clearUserLocalData();
    await vi.waitFor(() => expect(rows.size).toBe(0));
  });

  it('removes one message, and clearing never fails without IndexedDB', async () => {
    const id = await enqueuePendingMessage(message('abebe', 'sent'));
    await removePendingMessage(id);
    expect(rows.size).toBe(0);
    vi.stubGlobal('indexedDB', undefined);
    await expect(clearPendingMessages()).resolves.toBeUndefined();
  });
});
