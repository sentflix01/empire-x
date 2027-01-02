'use client';
/** "Continue with Telegram / WhatsApp", each shown only when the API says it is on (flags, settings, free replies left). */
import React, { useEffect, useState } from 'react';
import { Loader2, MessageCircle, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { phoneErrorText, startTelegram, type PhoneJourney, type PhoneOptions } from '@/lib/phoneSignIn';

interface Props {
  options: PhoneOptions;
  journey: PhoneJourney;
  onWhatsApp: () => void;
  onError: (message: string) => void;
  /** Shown after Telegram was refused: the button then says "Try again with Telegram". */
  again?: boolean;
}

export default function PhoneSignInButtons({ options, journey, onWhatsApp, onError, again = false }: Props) {
  const { t } = useTranslation();
  const [leaving, setLeaving] = useState(false);

  // Back from Telegram with the browser's Back button: the kept page must not stay busy.
  useEffect(() => {
    const ready = () => setLeaving(false);
    window.addEventListener('pageshow', ready);
    return () => window.removeEventListener('pageshow', ready);
  }, []);

  const telegram = async () => {
    setLeaving(true); onError('');
    try { window.location.assign(await startTelegram(journey)); } catch (err) { setLeaving(false); onError(phoneErrorText(t, err)); }
  };

  if (!options.telegram && !options.whatsapp) return null;
  return (
    <div className="mb-4 space-y-2" data-page-guide="auth-phone">
      {options.telegram && (
        <Button type="button" variant="outline" className="h-11 w-full font-medium" disabled={leaving} onClick={() => { void telegram(); }}>
          {leaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="mr-2 h-4 w-4" aria-hidden="true" />}
          {t(again ? 'phoneAuth.telegramAgain' : 'phoneAuth.telegram')}
        </Button>
      )}
      {options.whatsapp && (
        <Button type="button" variant="outline" className="h-11 w-full font-medium" disabled={leaving} onClick={onWhatsApp}>
          <MessageCircle className="mr-2 h-4 w-4" aria-hidden="true" />{t('phoneAuth.whatsapp')}
        </Button>
      )}
      <p className="text-center text-xs text-muted-foreground">{t(options.telegram ? 'phoneAuth.telegramHint' : 'phoneAuth.hint')}</p>
    </div>
  );
}
