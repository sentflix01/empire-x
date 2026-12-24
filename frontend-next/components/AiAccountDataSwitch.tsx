'use client';

import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import '@/lib/english/ai';
import { accountDataAllowed, setAccountDataAllowed } from '@/lib/aiAccountData';

/**
 * Whether answers may use the person's own shop, orders and sales (audit
 * NB-585). Kept on this device; the server reads nothing personal when it is off.
 */
export default function AiAccountDataSwitch() {
  const { t } = useTranslation();
  const hintId = useId();
  const [allowed, setAllowed] = useState(accountDataAllowed);

  return (
    <div className="shrink-0 border-t border-primary/30 bg-card/95 px-4 py-2">
      <label className="flex min-h-6 cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
        <input
          type="checkbox"
          checked={allowed}
          aria-describedby={hintId}
          onChange={(e) => { setAllowed(e.target.checked); setAccountDataAllowed(e.target.checked); }}
          className="h-4 w-4 shrink-0 accent-primary"
        />
        {t('ai.accountData')}
      </label>
      <p id={hintId} className="text-xs text-muted-foreground">{t('ai.accountDataHint')}</p>
    </div>
  );
}
