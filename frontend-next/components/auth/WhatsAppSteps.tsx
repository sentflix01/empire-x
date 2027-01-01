'use client';
/**
 * Waiting for WhatsApp: the person sends the ready-made message, then taps in WhatsApp the number shown here.
 * No code is typed. The page asks the API for news while it is visible, and again the moment the person comes back.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ExternalLink, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { apiErrorBody } from '@/lib/apiErrorMessage';
import {
  forgetWhatsAppAttempt, phoneErrorText, savedWhatsAppAttempt, startWhatsApp, whatsAppStatus,
  type PhoneSignInResult, type WhatsAppAttempt, type WhatsAppStatus,
} from '@/lib/phoneSignIn';

const ASK_EVERY_MS = 3000;
/** After two minutes, less often: many people can share one address behind a mobile operator. */
const SLOW_AFTER = 40;

interface Props { onResult: (result: PhoneSignInResult) => void; onCancel: () => void }

export default function WhatsAppSteps({ onResult, onCancel }: Props) {
  const { t } = useTranslation();
  const [attempt, setAttempt] = useState<WhatsAppAttempt | null>(null);
  const [status, setStatus] = useState<WhatsAppStatus>('waiting');
  const [error, setError] = useState('');
  const started = useRef(false);
  const live = attempt !== null && !error && (status === 'waiting' || status === 'asked');

  const start = useCallback(async (fresh: boolean) => {
    setError(''); setStatus('waiting'); setAttempt(null);
    try { setAttempt((!fresh && savedWhatsAppAttempt()) || await startWhatsApp()); } catch (err) { setError(phoneErrorText(t, err)); }
  }, [t]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void start(false);
  }, [start]);

  useEffect(() => {
    if (!live) return;
    let stopped = false; let asking = false; let asked = 0; let timer = 0;
    const ask = async () => {
      window.clearTimeout(timer);
      if (stopped || asking || document.visibilityState === 'hidden') return;
      asking = true;
      try {
        const news = await whatsAppStatus();
        // An answer is given once, so it is used even if this effect has just been replaced.
        if ('result' in news) { stopped = true; forgetWhatsAppAttempt(); onResult(news.result); return; }
        if (!stopped) setStatus(news.status);
        if (news.status !== 'waiting' && news.status !== 'asked') { stopped = true; forgetWhatsAppAttempt(); }
      } catch (err) {
        // No connection, or a busy server: ask again. A refusal from the API ends it.
        const code = apiErrorBody(err)?.status ?? 0;
        if (code >= 400 && code < 500 && code !== 429) { stopped = true; forgetWhatsAppAttempt(); setError(phoneErrorText(t, err)); }
      } finally {
        asking = false; asked += 1;
        if (!stopped) timer = window.setTimeout(() => { void ask(); }, asked > SLOW_AFTER ? ASK_EVERY_MS * 2 : ASK_EVERY_MS);
      }
    };
    const back = () => { void ask(); };
    timer = window.setTimeout(back, ASK_EVERY_MS);
    document.addEventListener('visibilitychange', back);
    return () => { stopped = true; window.clearTimeout(timer); document.removeEventListener('visibilitychange', back); };
  }, [live, onResult, t]);

  const cancel = () => { forgetWhatsAppAttempt(); onCancel(); };
  const ended = error || (status === 'waiting' || status === 'asked' ? '' : t(`phoneAuth.ended.${status}`));

  return (
    <div className="space-y-5">
      {ended && (
        <>
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">{ended}</p>
          <Button type="button" className="h-11 w-full font-medium" onClick={() => { void start(true); }}>{t('phoneAuth.tryAgain')}</Button>
        </>
      )}
      {!ended && !attempt && <p role="status" className="flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{t('phoneAuth.preparing')}</p>}
      {!ended && attempt && (
        <>
          <ol className="space-y-5">
            <li>
              <p className="text-sm font-medium">{t('phoneAuth.step1')}</p>
              <Button asChild className="mt-2 h-11 w-full font-medium">
                <a href={attempt.url} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-2 h-4 w-4" aria-hidden="true" />{t('phoneAuth.openWhatsApp')}</a>
              </Button>
              <div className="mt-3 hidden flex-col items-center gap-2 sm:flex">
                <p className="text-xs text-muted-foreground">{t('phoneAuth.scan')}</p>
                <span className="rounded-lg bg-white p-2"><QRCodeSVG value={attempt.url} size={128} role="img" aria-label={t('phoneAuth.scan')} /></span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{t('phoneAuth.byHand', { message: attempt.message, number: attempt.number })}</p>
            </li>
            <li>
              <p className="text-sm font-medium" id="whatsapp-match">{t('phoneAuth.step2')}</p>
              <p aria-labelledby="whatsapp-match" role="group" className="mt-2 rounded-xl bg-muted py-4 text-center text-5xl font-bold tabular-nums tracking-wider">{attempt.match}</p>
            </li>
          </ol>
          <p role="status" className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            {status === 'asked' ? t('phoneAuth.tapNow', { number: attempt.match }) : t('phoneAuth.waiting')}
          </p>
        </>
      )}
      <button type="button" onClick={cancel} className="mx-auto block min-h-11 text-sm font-medium text-primary hover:underline">{t('phoneAuth.otherWay')}</button>
    </div>
  );
}
