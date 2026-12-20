/** Contact forms (Buy, Book a room) fill from the account, also when it loads late. */
import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useState } from 'react';
import { useAccountPrefill } from '@/lib/useAccountPrefill';

type Account = { full_name?: string; email?: string } | undefined;

function useForm(account: Account, initial = { name: '', email: '', phone: '' }) {
  const [contact, setContact] = useState(initial);
  useAccountPrefill(account, setContact);
  return { contact, setContact };
}

describe('useAccountPrefill', () => {
  it('fills name and email once the account arrives', () => {
    const { result, rerender } = renderHook(({ account }: { account: Account }) => useForm(account), { initialProps: { account: undefined as Account } });
    expect(result.current.contact.name).toBe('');
    rerender({ account: { full_name: 'Abebe', email: 'abebe@example.test' } });
    expect(result.current.contact).toMatchObject({ name: 'Abebe', email: 'abebe@example.test' });
  });

  it('keeps what the person typed', () => {
    const { result, rerender } = renderHook(({ account }: { account: Account }) => useForm(account), { initialProps: { account: undefined as Account } });
    act(() => result.current.setContact((c) => ({ ...c, name: 'Typed name' })));
    rerender({ account: { full_name: 'Abebe', email: 'abebe@example.test' } });
    expect(result.current.contact).toMatchObject({ name: 'Typed name', email: 'abebe@example.test' });
  });
});
