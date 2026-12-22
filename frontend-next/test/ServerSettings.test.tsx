import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import '@/lib/i18n';
import ServerSettings from '@/components/admin/ServerSettings';

afterEach(cleanup);

it('says what to fix, and nothing for good settings', () => {
  render(<ServerSettings services={{ database: 'connected', payments: 'test keys: Chapa', mfa_key: 'set', jwt_secret: 'ok', statement_timeout: '2min' }} />);
  const text = screen.getAllByRole('listitem').map((li) => li.textContent);
  expect(text).toEqual([
    'Payments: test keys: Chapa — Right for the test period. Use live keys before launch.',
    'Two-step sign-in key: set', 'Session secret: ok',
    'Database query limit: 2min — See “Statement timeout” in DEPLOYMENT.md.',
  ]);
});

it('shows nothing when the server sends no settings (not an admin)', () => {
  const { container } = render(<ServerSettings services={{ database: 'connected' }} />);
  expect(container.innerHTML).toBe('');
});
