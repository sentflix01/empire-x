import { useEffect, type Dispatch, type SetStateAction } from 'react';

/**
 * Fills a contact form's name and email from the signed-in account, also when
 * the account arrives after the form opened (Buy now or Book tapped while the
 * page was still loading). Never overwrites what the person already typed.
 */
export function useAccountPrefill<T extends { name: string; email: string }>(
  account: { full_name?: string | null; email?: string | null } | null | undefined,
  setContact: Dispatch<SetStateAction<T>>,
): void {
  const name = account?.full_name ?? '';
  const email = account?.email ?? '';
  useEffect(() => {
    if (!name && !email) return;
    setContact((c) => ({ ...c, name: c.name || name, email: c.email || email }));
  }, [name, email, setContact]);
}
