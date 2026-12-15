/**
 * Sixth review (9 Dec 2026): fixed start times, meeting choice and weekly
 * lessons could only be set when a service was created. "Edit" loads a saved
 * service into the form; saving sends every field, and emptied ones as null
 * so they are cleared.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/client', () => ({ default: http }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import AppointmentSetupManager from '@/components/appointments/AppointmentSetupManager';

const svc = {
  id: 's1', business_id: 'b1', name: 'Piano lesson', description: null, duration_minutes: 45, buffer_minutes: 0, price: 400, currency: 'ETB',
  capacity: 1, active: true, start_times: ['09:00', '14:00'], meeting_modes: ['in_person', 'video'], weekly_max_weeks: null, deposit_amount: null, is_free: false,
};

beforeEach(() => {
  for (const f of Object.values(http)) f.mockReset();
  http.get.mockImplementation(async (url: string) => {
    if (url.endsWith('/services')) return { data: { enabled: true, services: [svc] } };
    if (url.endsWith('/availability')) return { data: { parallel: 1, rules: [], blocks: [] } };
    return { data: { staff: [] } };
  });
  http.put.mockImplementation(async (_url: string, body: Record<string, unknown>) => ({ data: { service: { ...svc, ...body } } }));
});

describe('editing a bookable service', () => {
  it('loads the saved settings, adds weekly lessons and clears the start times', async () => {
    render(<AppointmentSetupManager businessId="b1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Piano lesson' }));
    expect(screen.getByTestId('svc-editing')).toHaveTextContent('Editing Piano lesson');
    expect(screen.getByLabelText('Service')).toHaveValue('Piano lesson');
    expect(screen.getByLabelText('Fixed start times (optional)')).toHaveValue('09:00, 14:00');
    expect(screen.getByRole('checkbox', { name: 'Video call' })).toBeChecked();
    expect(screen.queryByRole('button', { name: /Add a bookable service/ })).toBeNull();

    fireEvent.change(screen.getByLabelText('Fixed start times (optional)'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Repeat every week (optional)'), { target: { value: '8' } });
    fireEvent.click(screen.getByTestId('svc-save'));

    await waitFor(() => expect(http.put).toHaveBeenCalledTimes(1));
    const [url, body] = http.put.mock.calls[0];
    expect(url).toBe('/api/businesses/b1/services/s1');
    expect(body).toMatchObject({ name: 'Piano lesson', duration_minutes: 45, price: 400, is_free: false, start_times: null,
      meeting_modes: ['in_person', 'video'], weekly_max_weeks: 8, deposit_amount: null });
    expect(await screen.findByText(/weekly up to 8 weeks/)).toBeInTheDocument();
    expect(screen.queryByTestId('svc-editing')).toBeNull();
    expect(screen.getByRole('button', { name: /Add a bookable service/ })).toBeInTheDocument();
  });

  it('cancel leaves the service unchanged', async () => {
    render(<AppointmentSetupManager businessId="b1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Piano lesson' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(http.put).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Service')).toHaveValue('');
  });
});
