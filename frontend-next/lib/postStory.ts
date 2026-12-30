import client from '@/lib/api/client';
import { uploadFile } from '@/lib/uploadFile';

/** Sent when a story was added outside the feed, so an open feed shows its ring. */
export const STORY_ADDED_EVENT = 'nodbusiness:story-added';

/** Uploads the photo or video and posts it as a story: personal, or for one of your businesses. */
export async function postStory(file: File, businessId?: string | null): Promise<void> {
  const url = await uploadFile(file);
  await client.post('/api/stories', {
    media_url: url,
    media_type: file.type.startsWith('video') ? 'video' : 'image',
    ...(businessId ? { business_id: businessId } : {}),
  });
}
