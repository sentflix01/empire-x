/**
 * The licence check starts on for self-drive cars only (300-type build run, 12 Dec 2026): a camera-hire
 * owner who never touched the box made every visitor confirm "Our operator holds a valid licence".
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

const kind = vi.hoisted(() => ({ value: 'equipment' }));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams({ business: 'b1', kind: kind.value }) }));
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/lib/api/entities', () => ({ entities: { Business: { filter: vi.fn(async () => [{ id: 'b1', business_name: 'Camera Rental' }]) } } }));
vi.mock('@/lib/api/rooms', async (orig) => ({ ...(await orig<object>()), listRooms: vi.fn(async () => []), fetchRoomBookings: vi.fn(async () => []) }));

import BusinessRooms from '@/views/BusinessRooms';

describe('new rental item', () => {
  it('a machine starts without the licence check', async () => {
    kind.value = 'equipment';
    render(<BusinessRooms />);
    fireEvent.click(await screen.findByRole('button', { name: /Add a machine/ }));
    expect(screen.getByRole('checkbox', { name: /operator holds a valid licence/ })).not.toBeChecked();
  });

  it('a self-drive vehicle starts with it', async () => {
    kind.value = 'vehicle';
    render(<BusinessRooms />);
    fireEvent.click(await screen.findByRole('button', { name: /Add a vehicle/ }));
    expect(screen.getByRole('checkbox', { name: /valid driving licence/ })).toBeChecked();
  });
});
