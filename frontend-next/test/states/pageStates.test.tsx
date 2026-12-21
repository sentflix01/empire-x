/** One look and one announcement for loading, empty and failed screens (audit NB-341). */
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Bell } from 'lucide-react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);

import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import LoadingState from '@/components/ui/LoadingState';
import PageSkeleton, { type PageSkeletonKind } from '@/components/ui/PageSkeleton';

const ROOT = path.resolve(__dirname, '../..');

describe('page states', () => {
  it('announces loading once, for the spinner and for every skeleton', () => {
    const { unmount } = render(<LoadingState />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
    unmount();
    for (const kind of ['feed', 'grid', 'list', 'chats'] satisfies PageSkeletonKind[]) {
      const view = render(<PageSkeleton kind={kind} />);
      expect(screen.getAllByRole('status', { name: 'Loading' })).toHaveLength(1);
      view.unmount();
    }
  });

  it('an empty screen has a heading, a hint and the next step, and is not an alert', () => {
    render(<EmptyState icon={Bell} title="Nothing yet" message="It will show here"><a href="/x">Start</a></EmptyState>);
    expect(screen.getByRole('heading', { name: 'Nothing yet' })).toBeTruthy();
    expect(screen.getByText('It will show here')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Start' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a failed screen is an alert with a translated retry button', () => {
    const retry = vi.fn();
    render(<ErrorState message="Could not load" onRetry={retry} />);
    expect(screen.getByRole('alert').textContent).toContain('Could not load');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('the busiest pages have a loading.tsx in their own layout', () => {
    for (const page of ['feed', 'marketplace', 'orders', 'messages', 'showrooms', 'notifications']) {
      expect(fs.readFileSync(path.join(ROOT, 'app/(app)', page, 'loading.tsx'), 'utf8')).toContain('<PageSkeleton kind=');
    }
  });

  it('views use LoadingState, not a hand-made centred spinner', () => {
    const own = /<div className="flex justify-center py-\d+">\s*<(?:div|Loader2) className="[^"]*animate-spin/;
    const bad = fs.readdirSync(path.join(ROOT, 'views')).filter((f) => f.endsWith('.tsx') && own.test(fs.readFileSync(path.join(ROOT, 'views', f), 'utf8')));
    expect(bad).toEqual([]);
  });
});
