/**
 * Social | Business tabs at the top of the feed (navigation_v2, 2026-11-26).
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React, { useState } from 'react';
import '@/lib/i18n';
import FeedModeTabs from '@/components/feed/FeedModeTabs';
import type { ActiveView } from '@/lib/ProfileViewContext';

function Harness({ onChange }: { onChange: (v: ActiveView) => void }) {
  const [value, setValue] = useState<ActiveView>('personal');
  return <FeedModeTabs value={value} onChange={(v) => { setValue(v); onChange(v); }} />;
}

describe('FeedModeTabs', () => {
  it('labels the tabs Social and Business, Social selected for the personal feed', () => {
    render(<Harness onChange={vi.fn()} />);
    expect(screen.getByRole('tablist', { name: 'Feed' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Social' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Business' })).toHaveAttribute('aria-selected', 'false');
  });

  it('switches the feed by click and by arrow keys, keeping one tab in the tab order', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Business' }));
    expect(onChange).toHaveBeenLastCalledWith('business');
    expect(screen.getByRole('tab', { name: 'Business' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: 'Social' })).toHaveAttribute('tabindex', '-1');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Business' }), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('personal');
    expect(screen.getByRole('tab', { name: 'Social' })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Social' }), { key: 'End' });
    expect(onChange).toHaveBeenLastCalledWith('business');
  });

  it('does nothing when the selected tab is clicked again', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Social' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows the selected tab in the brand blue for both feeds and sticks under the header (owner, 25 Dec 2026)', () => {
    render(<Harness onChange={vi.fn()} />);
    expect(screen.getByRole('tablist', { name: 'Feed' })).toHaveClass('sticky', 'top-14');
    expect(screen.getByRole('tab', { name: 'Social' })).toHaveClass('bg-primary');
    fireEvent.click(screen.getByRole('tab', { name: 'Business' }));
    const business = screen.getByRole('tab', { name: 'Business' });
    expect(business).toHaveClass('bg-primary');
    expect(business.getAttribute('style') ?? '').not.toMatch(/background/);
    expect(screen.getByRole('tab', { name: 'Social' })).not.toHaveClass('bg-primary');
  });
});
