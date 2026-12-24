/**
 * Offline send queue — persists pending (unsent) messages in IndexedDB so
 * they survive page refreshes.  The database is named 'msgQueue', version 1,
 * with a single object store 'pending' whose key is the message's UUID id.
 *
 * Each message belongs to the person who wrote it: only they get it back and
 * send it, and signing out empties the queue (lib/clearUserLocalData.ts, F-069).
 */

export interface PendingMessage {
  id: string;
  /** Who wrote it. Missing on messages queued before 2026-12-22. */
  userId?: string;
  conversationId: string;
  content: string;
  type: string;
  replyToId: string | null;
  createdAt: string;
}

const DB_NAME = 'msgQueue';
const DB_VERSION = 1;
const STORE = 'pending';

/** Opens (and, on first use, initialises) the IndexedDB database. */
function openDB(): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request: IDBOpenDBRequest = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: false });
      }
    };

    request.onsuccess = (event: Event) => {
      resolve((event.target as IDBOpenDBRequest).result);
    };

    request.onerror = (event: Event) => {
      reject((event.target as IDBOpenDBRequest).error);
    };
  });
}

/** A message with no owner recorded is never sent on: it could be someone else's. */
const isOwn = (m: PendingMessage, userId: string | null) => Boolean(userId) && m.userId === userId;

/** Generates a RFC-4122 v4 UUID using the Web Crypto API. */
export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // crypto.randomUUID needs https; getRandomValues also works on plain http (a phone on the local network).
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Persists a pending message to IndexedDB and resolves with the generated id.
 */
export function enqueuePendingMessage(
  msg: Omit<PendingMessage, 'id'>,
): Promise<string> {
  return openDB().then(
    (db) =>
      new Promise<string>((resolve, reject) => {
        const id = generateUUID();
        const record: PendingMessage = { ...msg, id };
        const tx = db.transaction(STORE, 'readwrite');
        const store = tx.objectStore(STORE);
        const request: IDBRequest<IDBValidKey> = store.add(record);

        request.onsuccess = () => resolve(id);
        request.onerror = (event: Event) => {
          reject((event.target as IDBRequest).error);
        };
      }),
  );
}

/**
 * Returns all pending messages for a specific conversation, ordered by
 * createdAt ascending.
 */
export function getPendingMessages(
  conversationId: string,
  userId: string | null,
): Promise<PendingMessage[]> {
  return openDB().then(
    (db) =>
      new Promise<PendingMessage[]>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const store = tx.objectStore(STORE);
        const request: IDBRequest<PendingMessage[]> = store.getAll() as IDBRequest<PendingMessage[]>;

        request.onsuccess = (event: Event) => {
          const all = (event.target as IDBRequest<PendingMessage[]>).result;
          const filtered = all
            .filter((m) => m.conversationId === conversationId && isOwn(m, userId))
            .sort(
              (a, b) =>
                new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
            );
          resolve(filtered);
        };

        request.onerror = (event: Event) => {
          reject((event.target as IDBRequest).error);
        };
      }),
  );
}

/**
 * Removes a single pending message by its id.
 */
export function removePendingMessage(id: string): Promise<void> {
  return openDB().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        const store = tx.objectStore(STORE);
        const request: IDBRequest<undefined> = store.delete(id);

        request.onsuccess = () => resolve();
        request.onerror = (event: Event) => {
          reject((event.target as IDBRequest).error);
        };
      }),
  );
}

/**
 * Returns this person's pending messages across all conversations (used on
 * reconnect to send them).
 */
export function getAllPendingMessages(userId: string | null): Promise<PendingMessage[]> {
  return openDB().then(
    (db) =>
      new Promise<PendingMessage[]>((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const store = tx.objectStore(STORE);
        const request: IDBRequest<PendingMessage[]> = store.getAll() as IDBRequest<PendingMessage[]>;

        request.onsuccess = (event: Event) => {
          const all = (event.target as IDBRequest<PendingMessage[]>).result;
          resolve(
            all.filter((m) => isOwn(m, userId)).sort(
              (a, b) =>
                new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
            ),
          );
        };

        request.onerror = (event: Event) => {
          reject((event.target as IDBRequest).error);
        };
      }),
  );
}

/** Empties the queue on this device (sign-out). Never rejects. */
export function clearPendingMessages(): Promise<void> {
  if (typeof indexedDB === 'undefined') return Promise.resolve();
  return openDB().then(
    (db) =>
      new Promise<void>((resolve) => {
        const request = db.transaction(STORE, 'readwrite').objectStore(STORE).clear();
        request.onsuccess = () => resolve();
        request.onerror = () => resolve();
      }),
  ).catch(() => undefined);
}
