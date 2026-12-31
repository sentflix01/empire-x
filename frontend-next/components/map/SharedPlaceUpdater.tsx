'use client';
import { useEffect } from 'react';
import { devicePosition, sendPlace, stopUpdating, updateDue, wouldAsk } from '@/lib/locationSharing';

/**
 * Keeps a shared location current, only while the app is open and in front, and only on the device where the person
 * turned sharing on. It never opens the browser's location question by itself.
 */
export default function SharedPlaceUpdater({ userId }: { userId: string }) {
  useEffect(() => {
    let busy = false;
    const update = async () => {
      if (busy || document.visibilityState !== 'visible' || !updateDue(userId)) return;
      busy = true;
      try {
        if (!await wouldAsk()) await sendPlace(userId, await devicePosition());
      } catch (err) {
        // Sharing was turned off on another device.
        if ((err as { response?: { status?: number } }).response?.status === 409) stopUpdating(userId);
      } finally { busy = false; }
    };
    void update();
    const timer = window.setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', update); };
  }, [userId]);
  return null;
}
