import { clearPendingMessages } from '@/lib/messageSendQueue';

/**
 * Removes per-account data this browser keeps (localStorage and the offline
 * message queue), on explicit
 * logout. Phones and computers are often shared (family devices, internet
 * cafés), so the next person must not be able to read the previous user's AI
 * assistant conversations or message drafts, nor send their queued messages.
 *
 * Showroom builder drafts (`nodbusiness_builder_draft:*`) are kept on purpose:
 * the builder promises "Saved on this device". Clear them here too if product
 * decides privacy on shared devices outweighs that promise.
 */
const USER_KEY_PREFIXES = ["nodbusiness_ai_history:", "nodbusiness:chat-draft:"];

export function clearUserLocalData(): void {
  if (typeof window === "undefined") return;
  void clearPendingMessages();
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && USER_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) keys.push(key);
    }
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Storage can be blocked (private mode, policy); logout must still finish.
  }
}
