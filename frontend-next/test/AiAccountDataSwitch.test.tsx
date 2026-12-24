import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/lib/i18n';
import '@/lib/english/ai';

// NB-585: the person decides, per device, whether answers may use their account data.
beforeEach(() => { vi.resetModules(); window.localStorage.clear(); });
afterEach(cleanup);

it('is on at first, and remembers being switched off', async () => {
  const { default: Switch } = await import('@/components/AiAccountDataSwitch');
  const { accountDataAllowed } = await import('@/lib/aiAccountData');
  render(<Switch />);
  const box = screen.getByRole('checkbox', { name: 'Use my account data in answers' }) as HTMLInputElement;
  expect(box.checked).toBe(true);
  expect(box).toHaveAccessibleDescription(/short summary is sent to the AI service/);
  fireEvent.click(box);
  expect(box.checked).toBe(false);
  expect(accountDataAllowed()).toBe(false);
  vi.resetModules();
  expect((await import('@/lib/aiAccountData')).accountDataAllowed()).toBe(false);
});
