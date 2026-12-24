import React from 'react';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'user-1' }, authChecked: true, isAuthenticated: true }) }));
import Scorecard from '@/views/Scorecard';
import { renderWithQuery } from '@/test/utils/renderWithQuery';

const { api } = vi.hoisted(() => ({ api: { get: vi.fn() } }));
vi.mock('@/lib/api/client', () => ({ default: api }));

const scorecard = {
  overall: { grade: 'A', score: 94 },
  dimensions: [
    { key: 'docs', label: 'Documentation', grade: 'A', score: 96, checks: [
      { label: 'Generated API reference', status: 'pass', detail: '392 endpoints in api-catalog.json' },
    ] },
  ],
  liveSignals: {
    migrationsApplied: 92, endpoints: 392, errorsLastHour: 0, payments24h: 0,
    backupAgeH: 5, redisUp: true, activeAlerts: 0,
  },
  generatedAt: '2026-12-09T00:00:00.000Z',
};

describe('Scorecard', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.get.mockResolvedValue({ data: scorecard });
  });

  it('shows the live signals without the removed generated-docs tiles', async () => {
    renderWithQuery(<Scorecard />);

    expect(await screen.findByText('API endpoints')).toBeInTheDocument();
    expect(screen.getByText('392')).toBeInTheDocument();
    expect(screen.getByText('Migrations')).toBeInTheDocument();
    expect(screen.queryByText('Prod docs')).not.toBeInTheDocument();
    expect(screen.queryByText('Task reports')).not.toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/api/devops/scorecard');
  });
});
