'use client';
/**
 * The number on the My business button: orders that need the owner's answer
 * (payments to confirm, requests, orders to finish), counted by the API with
 * the same rules as the page it opens (backend/lib/sellerTodo.ts).
 * It follows new notifications and changes the owner makes on Orders, with a
 * slow poll as a fallback.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import client from '@/lib/api/client';
import { getSocket } from '@/lib/socket';

const CHANGED = 'nb:business-waiting-changed';

// The last number, for other parts of the screen: the menu's button asks the API, the rest only reads it.
let known: { userId: string; count: number } | null = null;
const readers = new Set<() => void>();
const publish = (next: { userId: string; count: number }) => { known = next; readers.forEach((read) => read()); };
const subscribe = (read: () => void) => { readers.add(read); return () => { readers.delete(read); }; };

/** The number useBusinessWaiting last got for this person, without asking again; 0 until there is one. */
export function useKnownBusinessWaiting(userId: string | null | undefined): number {
  const last = useSyncExternalStore(subscribe, () => known, () => null);
  return userId && last?.userId === userId ? last.count : 0;
}

/** Call it after the owner's orders were loaded or changed, so the number follows at once. */
export function refreshBusinessWaiting(): void {
  window.dispatchEvent(new Event(CHANGED));
}

/** Without a user id (signed out, no business, my_business off) it asks nothing and answers 0. */
export function useBusinessWaiting(userId: string | null | undefined): number {
  const [state, setState] = useState<{ userId: string; count: number } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let latest = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () => {
      const mine = ++latest; // only the newest answer counts
      client.get('/api/businesses/mine/waiting-count').then(({ data }) => {
        if (mine === latest && typeof data?.count === 'number') { setState({ userId, count: data.count }); publish({ userId, count: data.count }); }
      }).catch(() => undefined); // no answer: the last number stays
    };
    const loadSoon = () => { clearTimeout(timer); timer = setTimeout(load, 300); };

    load();
    const socket = getSocket(); // AppLayout connects it
    socket.on('new_notification', loadSoon);
    window.addEventListener(CHANGED, loadSoon);
    const poll = setInterval(load, 5 * 60 * 1000);
    return () => {
      latest = -1;
      clearTimeout(timer);
      clearInterval(poll);
      socket.off('new_notification', loadSoon);
      window.removeEventListener(CHANGED, loadSoon);
    };
  }, [userId]);

  return userId && state?.userId === userId ? state.count : 0;
}
