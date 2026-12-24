/**
 * Audit NB-326 (WCAG 2.2 SC 1.3.1, 1.3.5, 4.1.2): the seller and profile form
 * fields are named by their visible labels, and groups of buttons by their
 * captions. jsx-a11y's label rule now covers the design-system <Label> too
 * (eslint.config.mjs), so a new unlinked label fails lint.
 */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn(() => Promise.resolve({ data: [] })), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);

import CouponsManage from '@/views/CouponsManage';
import { GroupLabel } from '@/components/ui/label';

describe('coupon form labels (NB-326)', () => {
  it('names every field by its visible label', async () => {
    render(<CouponsManage />);
    fireEvent.click(await screen.findByRole('button', { name: /New Coupon/ }));
    for (const name of ['Coupon Code', 'Discount Value', 'Min. Order', 'Usage Limit', 'Expires At']) {
      expect(screen.getByLabelText(name)).toBeInstanceOf(HTMLInputElement);
    }
    expect(screen.getByLabelText('Discount Type').tagName).toBe('BUTTON');
    expect(screen.getByLabelText('Expires At')).toHaveAttribute('type', 'date');
  });
});

describe('GroupLabel', () => {
  it('names a group without being a <label>', () => {
    render(<div><GroupLabel id="g">Theme colour</GroupLabel><div role="group" aria-labelledby="g"><button type="button">Blue</button></div></div>);
    expect(screen.getByRole('group', { name: 'Theme colour' })).toBeInTheDocument();
    expect(document.querySelector('label')).toBeNull();
  });
});
