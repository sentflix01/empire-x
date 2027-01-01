'use client';

import { useState } from 'react';
import { FlaskConical, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';

export default function WorkspaceSwitcher() {
  const { t } = useTranslation();
  const { user, isAuthenticated, logout } = useAuth();
  const [switching, setSwitching] = useState(false);
  if (!isAuthenticated || !user) return null;

  const exitDemo = () => {
    if (switching) return;
    setSwitching(true);
    logout('/');
  };

  if (!user.demo_session_active && !user.is_demo) return null;
  const demoMessage = user.demo_session_anonymous
    ? t('shell.demoAnonymous')
    : user.demo_session_active
      ? t('shell.demoActive')
      : t('shell.demoLegacy');
  return (
    <div role="status" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary-subtle px-4 py-3 text-primary-subtle-foreground">
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span><strong>{t('shell.demoPractice')}</strong> · {demoMessage}</span>
      </div>
      <Button size="sm" variant="outline" disabled={switching} onClick={() => void exitDemo()}>
        {switching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {t('shell.demoLogOut')}
      </Button>
    </div>
  );
}
