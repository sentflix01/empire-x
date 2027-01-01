import { act, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import client from '@/lib/api/client';
import i18n, { setChosenLanguage } from '@/lib/i18n';
import type { AuthUser } from '@/lib/AuthContext';
import AccountLanguage from '@/lib/languages/accountLanguage';

const put = vi.spyOn(client, 'put');
let user: Partial<AuthUser> | null = null;
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user }) }));
const open = (who: Partial<AuthUser> | null) => { user = who && { id: 'u1', ...who }; return render(<AccountLanguage />); };

describe('the language kept with the account, for its emails', () => {
  beforeEach(() => { localStorage.clear(); put.mockReset().mockResolvedValue({ data: {} }); });
  afterEach(async () => { localStorage.clear(); await i18n.changeLanguage('en'); });

  it('saves the language someone chose', async () => {
    await setChosenLanguage('am', 'ET');
    open({ language: null });
    await act(async () => {});
    expect(put).toHaveBeenCalledExactlyOnceWith('/api/auth/language', { language: 'am' });
  });

  it('saves it again when they switch', async () => {
    await setChosenLanguage('am', 'ET');
    open({ language: 'am' });
    expect(put).not.toHaveBeenCalled();
    await act(() => setChosenLanguage('en', null));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/api/auth/language', { language: 'en' }));
  });

  it('saves the last choice when they switch while one is being saved', async () => {
    let finish = () => {};
    put.mockImplementationOnce(() => new Promise((resolve) => { finish = () => resolve({ data: {} }); }));
    await setChosenLanguage('am', 'ET');
    open({ language: null });
    await act(() => setChosenLanguage('en', null));
    expect(put).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(put).toHaveBeenLastCalledWith('/api/auth/language', { language: 'en' });
  });

  it('keeps Amharic when they sign in on a computer where nothing was chosen', () => {
    open({ language: 'am' });
    expect(put).not.toHaveBeenCalled();
  });

  it('sends nothing for English by default, guests, demo practice or an account behind the age screen', async () => {
    open({ language: null });
    await setChosenLanguage('am', 'ET');
    put.mockClear();
    open(null);
    open({ demo_session_active: true });
    open({ needs_age_confirmation: true });
    expect(put).not.toHaveBeenCalled();
  });
});
