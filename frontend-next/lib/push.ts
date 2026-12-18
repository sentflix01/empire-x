/**
 * push.ts — Web Push subscription helpers
 * Registers the service worker, fetches the VAPID key, and
 * subscribes/unsubscribes the browser from push notifications.
 */
import client from "@/lib/api/client";

const SW_PATH = "/sw.js";

/** Convert a URL-safe base64 string to an ArrayBuffer (for VAPID key). */
function urlBase64ToArrayBuffer(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes.buffer;
}

/** Register the service worker (idempotent). */
export async function registerSW(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register(SW_PATH, { scope: "/" });
    return reg;
  } catch {
    return null;
  }
}

/** Returns true if push is supported and permission is granted. */
export function isPushGranted(): boolean {
  return "Notification" in window && Notification.permission === "granted";
}

/** Returns the current Notification permission state. */
export function getPushPermission(): NotificationPermission | "unsupported" {
  if (!("Notification" in window)) return "unsupported";
  return Notification.permission;
}

/**
 * Request permission and subscribe to push.
 * Returns true on success.
 */
export async function subscribeToPush(): Promise<boolean> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return false;

  // Request permission
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return false;

  try {
    // Get VAPID public key from backend
    const { data } = await client.get("/api/push/vapid-public-key");
    if (!data.publicKey) return false;

    const reg = await registerSW();
    if (!reg) return false;

    const subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToArrayBuffer(data.publicKey),
    });

    // Send subscription to backend
    const sub = subscription.toJSON();
    await client.post("/api/push/subscribe", {
      endpoint: sub.endpoint,
      keys: { p256dh: sub.keys?.p256dh, auth: sub.keys?.auth },
    });

    return true;
  } catch {
    return false;
  }
}

/** Unsubscribe from push and remove from backend. */
export async function unsubscribeFromPush(): Promise<boolean> {
  if (!("serviceWorker" in navigator)) return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration(SW_PATH);
    const subscription = await reg?.pushManager.getSubscription();
    if (!subscription) return true;

    // The browser subscription goes even if the server call fails, so this
    // device stops receiving notifications either way (NB-527).
    let removedOnServer = true;
    try {
      await client.delete("/api/push/unsubscribe", {
        data: { endpoint: subscription.endpoint },
      });
    } catch {
      removedOnServer = false;
    }
    await subscription.unsubscribe();
    return removedOnServer;
  } catch {
    return false;
  }
}

/**
 * On sign-out: drop this browser's push subscription so the next person on a
 * shared device does not receive the previous account's notifications
 * (NB-528). No API call (the token is already gone); the server row is
 * removed the next time a send to it answers 410. Never throws.
 */
export async function dropDevicePushSubscription(): Promise<void> {
  try {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration(SW_PATH);
    const subscription = await reg?.pushManager.getSubscription();
    await subscription?.unsubscribe();
  } catch {
    /* best effort */
  }
}
