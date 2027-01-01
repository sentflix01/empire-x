'use client';
/** /auth/telegram/callback?code=…&state=… — where Telegram sends people back after "Continue with Telegram". */
import { useState } from 'react';
import PageSuspense from '@/components/PageSuspense';
import { useRouter, useSearchParams } from 'next/navigation';
import PhoneSignIn from '@/components/auth/PhoneSignIn';
import { savedJourney } from '@/lib/phoneSignIn';

function TelegramCallback() {
  const router = useRouter();
  const query = useSearchParams();
  const [telegram] = useState(() => ({ code: query.get('code'), state: query.get('state') }));
  const [journey] = useState(savedJourney);
  return <PhoneSignIn telegram={telegram} journey={journey} onLeave={() => router.replace('/login')} />;
}

export default function TelegramCallbackPage() {
  return <PageSuspense><TelegramCallback /></PageSuspense>;
}
