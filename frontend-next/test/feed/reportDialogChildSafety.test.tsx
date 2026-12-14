/**
 * Report dialog: child-safety reasons (DECISIONS 2026-12-09, decision 2;
 * audit NB-026, NB-201) come first with plain wording, and picking one tells
 * the person the item is hidden at once and not to share it.
 */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import en from '@/locales/en.json';

const { report } = vi.hoisted(() => ({ report: vi.fn().mockResolvedValue(undefined) }));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string) => key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], en) as string ?? fallback ?? key,
  }),
}));
vi.mock('@/lib/socialApi', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/socialApi')>()), report }));

import ReportDialog from '@/components/feed/ReportDialog';
import { REPORT_REASONS } from '@/lib/socialApi';

describe('Report dialog child-safety reasons', () => {
  it('lists child safety and under 18 first, each with an English label', () => {
    expect(REPORT_REASONS.slice(0, 3).map((r) => r.value)).toEqual(['child_safety', 'underage', 'self_harm']);
    for (const r of REPORT_REASONS) expect(en.report.reasons).toHaveProperty(r.value);
    expect(en.messages.room.reason).toHaveProperty('child_safety');
    expect(en.messages.room.reason).toHaveProperty('underage');
  });

  it('explains the item is hidden at once and not to share it, then sends the reason', async () => {
    render(<ReportDialog open onOpenChange={() => {}} targetType="post" targetId="00000000-0000-0000-0000-000000000001" />);
    expect(screen.queryByRole('note')).toBeNull();
    fireEvent.click(screen.getByLabelText('Child sexual abuse or exploitation'));
    expect(screen.getByRole('note')).toHaveTextContent(/hide it right away/);
    expect(screen.getByRole('note')).toHaveTextContent(/don't download, screenshot or share/);
    fireEvent.click(screen.getByRole('button', { name: en.report.send }));
    await waitFor(() => expect(report).toHaveBeenCalledWith('post', '00000000-0000-0000-0000-000000000001', 'child_safety', ''));
  });
});
