/** Where, and in which language, to email a member. Apart from lib/emailText.ts, which needs no database. */
import pool from '../db/pool';
import { emailLanguage, type EmailLanguage } from './emailText';

/** A member's email address and the language to write to them in (users.language, migrate151); English when not known. */
export async function memberEmail(userId: string): Promise<{ to: string; lang: EmailLanguage } | null> {
  const { rows } = await pool.query<{ email: string | null; language: string | null }>('SELECT email, language FROM users WHERE id=$1', [userId]);
  return rows[0]?.email ? { to: rows[0].email, lang: emailLanguage(rows[0].language) ?? 'en' } : null;
}
