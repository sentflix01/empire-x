/**
 * Admin delete user blocked by open orders (DECISIONS 2026-12-09 App batch,
 * decision 7): the override checkbox and a required reason appear only when
 * the server says the block can be overridden.
 */
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DeleteUserBlockedDialog, { type DeleteUserBlock } from '@/components/admin/DeleteUserBlockedDialog';

const base: DeleteUserBlock = {
  userId: 'user-1',
  code: 'OPEN_ORDERS',
  message: 'Finish or cancel your open orders before deleting your account.',
  overridable: true,
  orders: [{ id: '11111111-aaaa-bbbb-cccc-000000000001', status: 'awaiting_payment', role: 'seller', unpaid: true }],
};

describe('DeleteUserBlockedDialog', () => {
  it('needs the checkbox and a reason of 20+ characters before overriding', () => {
    const onOverride = vi.fn();
    render(<DeleteUserBlockedDialog block={base} onClose={vi.fn()} onOverride={onOverride} />);
    const confirm = screen.getByRole('button', { name: 'Cancel orders and delete' });
    expect(confirm).toBeDisabled();
    expect(screen.getByText(/awaiting payment/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox'));
    const reason = screen.getByLabelText(/Reason/);
    fireEvent.change(reason, { target: { value: 'too short' } });
    expect(confirm).toBeDisabled();

    fireEvent.change(reason, { target: { value: '  Confirmed scam account, orders unpaid  ' } });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    expect(onOverride).toHaveBeenCalledWith('Confirmed scam account, orders unpaid');
  });

  it('offers no override when the server says it is not allowed', () => {
    render(
      <DeleteUserBlockedDialog
        block={{ ...base, overridable: false, orders: [{ ...base.orders[0], status: 'paid', unpaid: false }] }}
        onClose={vi.fn()}
        onOverride={vi.fn()}
      />,
    );
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cancel orders and delete' })).toBeNull();
    expect(screen.getByText(/cannot be overridden/)).toBeInTheDocument();
    expect(screen.getByText(/blocks deletion/)).toBeInTheDocument();
  });
});
