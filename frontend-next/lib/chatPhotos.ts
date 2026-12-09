/**
 * Private chat photos (DECISIONS.md 2026-12-09, decision 5; NB-077).
 *
 * A photo is uploaded to the chat's private storage first; the message is
 * then sent with the returned reference. Everyone reads photos through links
 * the server signs on read (1 hour), so an expired link is refreshed with
 * refreshChatPhoto instead of being kept forever.
 */
import client from '@/lib/api/client';

export interface UploadedChatPhoto {
  /** "private:messages/…": the content of the image message to send. */
  ref: string;
  /** A short-lived link for the sender's own preview. */
  url: string | null;
  expires_at: string | null;
}

export async function uploadChatPhoto(conversationId: string, file: Blob): Promise<UploadedChatPhoto> {
  const formData = new FormData();
  formData.append('file', file);
  // Let the browser provide the multipart boundary required by multer.
  const res = await client.post(`/api/messages/conversations/${encodeURIComponent(conversationId)}/attachments`, formData);
  return res.data as UploadedChatPhoto;
}

/** A fresh link for one photo message, or null when it can no longer be shown. */
export async function refreshChatPhoto(messageId: string): Promise<{ url: string; expires_at: string } | null> {
  try {
    const res = await client.get(`/api/messages/${encodeURIComponent(messageId)}/media`);
    const data = res.data as { url?: string; expires_at?: string };
    return data.url ? { url: data.url, expires_at: data.expires_at ?? '' } : null;
  } catch {
    return null;
  }
}
