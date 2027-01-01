'use client';
/**
 * Keeps the language of the signed-in person's account in step with the one they chose here, so emails sent while
 * they are away (a new order, a reported payment) come in it (DECISIONS 2027-01-01, "Seller emails in the seller's language").
 *
 * Only a choice is saved, or a screen already in Amharic when the account has no language yet: someone who reads
 * Amharic and signs in once on another computer, in English by default, keeps Amharic.
 */
import { useEffect } from 'react';
import client from '@/lib/api/client';
import i18n, { LANGUAGE_PREF_EVENT } from '@/lib/i18n';
import { useAuth } from '@/lib/AuthContext';
import { readChosenLanguage } from './preference';

type AccountLanguage = 'en' | 'am';

/** What the account should hold, or null when it already does. An account without a language gets English emails. */
export function languageToSave(saved: AccountLanguage | null | undefined): AccountLanguage | null {
  const chosen = readChosenLanguage()?.lang;
  const shown = chosen ?? saved ?? (i18n.language || 'en').split('-')[0];
  const wanted: AccountLanguage = shown === 'am' ? 'am' : 'en';
  return wanted === (saved ?? 'en') ? null : wanted;
}

/** Mounted once inside AuthProvider (app/providers.tsx). Shows nothing. */
export default function AccountLanguage(): null {
  const { user } = useAuth();
  // Demo practice is a throwaway account; an account behind the age screen may not change anything yet.
  const userId = user && !user.demo_session_active && !user.needs_age_confirmation && !user.age_restricted ? user.id ?? null : null;
  const loaded = user?.language;
  useEffect(() => {
    if (!userId) return undefined;
    let saved = loaded;
    let sending = false;
    const sync = async () => {
      const language = languageToSave(saved);
      if (!language || sending) return;
      sending = true;
      let done = false;
      try {
        await client.put('/api/auth/language', { language });
        saved = language;
        done = true;
      } catch { /* tried again on the next load or change */ } finally { sending = false; }
      // They may have switched again while it was being saved.
      if (done) void sync();
    };
    const onChange = () => { void sync(); };
    onChange();
    window.addEventListener(LANGUAGE_PREF_EVENT, onChange);
    i18n.on('languageChanged', onChange);
    return () => { window.removeEventListener(LANGUAGE_PREF_EVENT, onChange); i18n.off('languageChanged', onChange); };
  }, [userId, loaded]);
  return null;
}
