/**
 * services/adminChatAccess.ts — when a site admin may open a chat they are not in
 * (audit NB-314; Privacy Policy: "Admins read a message only when it is reported
 * or must be investigated").
 *
 * Reading only, and only while a message in that chat is reported, held, removed
 * or under appeal. Every opening leaves an admin.override entry (NB-056).
 */
import type { Request } from 'express';
import pool from '../db/pool';
import { isAdminWithMfa } from '../lib/adminMfa';
import { recordAdminOverride } from '../lib/adminOverride';
import { chatHasRetainedMessages } from '../lib/moderationRetention';

export const ADMIN_CHAT_REFUSED = 'Admins can open a chat only to read it, and only while a message in it is reported or under review.';

export async function adminMayReadChat(req: Request, conversationId: string, memberIds: string[]): Promise<boolean> {
  if (req.method !== 'GET' || !isAdminWithMfa(req.user)) return false;
  if (!(await chatHasRetainedMessages(pool, conversationId))) return false;
  recordAdminOverride(req, memberIds);
  return true;
}
