/**
 * The section toolbar in Studio's Live preview (flag studio_preview_editing):
 * labelled buttons in the tab order, Delete asks before removing, Add below
 * offers only sections not on the page, and the auto-added contact block and
 * footer have no toolbar.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import axe from 'axe-core';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockRejectedValue(new Error('offline')) }, apiFetch: vi.fn() }));
vi.mock('@/lib/socket', () => ({ getIO: () => null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
vi.mock('@/lib/api/entities', () => ({ entities: { Product: { filterPage: vi.fn().mockResolvedValue({ items: [] }) } } }));

import BuilderPreview from '@/components/showroom/BuilderPreview';
import type { PreviewEditing } from '@/components/showroom/studio/PreviewSectionFrame';

const DATA = { title: 'Selam Bakery', subtitle: 'Fresh bread', aboutTitle: 'Our story', aboutDesc: 'Since 2010', faqTitle: 'Questions', faqs: [{ question: 'Deliver?', answer: 'Yes' }] };
const SECTIONS = ['hero', 'about', 'faq'];

function setup(selectedKey: string | null = null) {
  const editing: PreviewEditing = {
    selectedKey, activeSections: SECTIONS,
    onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
  };
  const utils = render(<BuilderPreview formData={DATA} activeSections={SECTIONS} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />);
  return { editing, ...utils };
}

beforeEach(() => { Element.prototype.scrollIntoView = vi.fn(); });

describe('Live preview section toolbar', () => {
  it('gives each chosen section a labelled toolbar, and none to the added contact block', () => {
    const { container } = setup();
    const bars = screen.getAllByRole('toolbar');
    expect(bars).toHaveLength(3);
    expect(container.querySelectorAll('[data-preview-section]')).toHaveLength(3);
    const about = screen.getByRole('toolbar', { name: /About.* section tools/ });
    for (const name of [/^Edit /, /^Move .* up$/, /^Move .* down$/, /^Add a section below /, /^Remove /]) {
      expect(within(about).getByRole('button', { name })).toBeInTheDocument();
    }
    expect(within(bars[0]).getByRole('button', { name: /up$/ })).toBeDisabled();
    expect(within(bars[2]).getByRole('button', { name: /down$/ })).toBeDisabled();
  });

  it('Edit, Move and a click on the section call Studio with the section key', () => {
    const { editing } = setup();
    const about = screen.getByRole('toolbar', { name: /About.* section tools/ });
    fireEvent.click(within(about).getByRole('button', { name: /^Edit / }));
    expect(editing.onEdit).toHaveBeenCalledWith('about', expect.any(HTMLElement));
    fireEvent.click(within(about).getByRole('button', { name: /down$/ }));
    expect(editing.onMove).toHaveBeenCalledWith('about', 1);
    expect(editing.onSelect).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Since 2010'));
    expect(editing.onSelect).toHaveBeenCalledWith('about');
  });

  it('Delete asks first: Cancel keeps the section, Remove removes it', async () => {
    const { editing } = setup();
    const about = screen.getByRole('toolbar', { name: /About.* section tools/ });
    fireEvent.click(within(about).getByRole('button', { name: /^Remove / }));
    let dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent(/Remove .*\?/);
    expect(dialog).toHaveTextContent(/words and photos are kept/);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(editing.onRemove).not.toHaveBeenCalled();

    fireEvent.click(within(about).getByRole('button', { name: /^Remove / }));
    dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
    expect(editing.onRemove).toHaveBeenCalledWith('about');
  });

  it('Add below offers sections not on the page and the next use of one that can repeat, and adds the one picked after this section', async () => {
    const { editing } = setup();
    const about = screen.getByRole('toolbar', { name: /About.* section tools/ });
    fireEvent.click(within(about).getByRole('button', { name: /^Add a section below / }));
    const picker = await screen.findByTestId('preview-add-picker');
    const names = within(picker).getAllByRole('button').map((b) => b.getAttribute('aria-label'));
    expect(names.length).toBeGreaterThan(10);
    // On the page already: questions can be used again (Premium), About cannot (DECISIONS 2026-12-30).
    expect(names.filter((n) => /FAQ|Questions/i.test(n ?? ''))).toEqual(['Add Questions & answers 2 Premium']);
    expect(names.some((n) => /^Add About/i.test(n ?? ''))).toBe(false);
    // A Premium or Pro badge is in the button's name, as it is in its visible text (WCAG 2.5.3).
    for (const btn of within(picker).getAllByRole('button')) {
      const visible = btn.textContent!.replace(/\s+/g, '');
      expect(btn.getAttribute('aria-label')!.replace(/\s+/g, '').endsWith(visible)).toBe(true);
    }
    fireEvent.click(within(picker).getByRole('button', { name: /^Add Our team/ }));
    expect(editing.onAddAfter).toHaveBeenCalledWith('about', 'team');
  });

  it('outlines the chosen section and shows its toolbar', () => {
    const { container } = setup('faq');
    expect(container.querySelector('[data-preview-section="faq"]')).toHaveAttribute('data-selected', 'true');
    expect(container.querySelector('[data-preview-section="about"]')).not.toHaveAttribute('data-selected');
  });

  it('without editing, the preview has no toolbars (full-screen preview, Studio flag off)', () => {
    render(<BuilderPreview formData={DATA} activeSections={SECTIONS} mode="desktop" showWhatsapp={false} fontFamily="Inter" />);
    expect(screen.queryByRole('toolbar')).toBeNull();
  });

  it('has no axe violations in the toolbars', async () => {
    const { container } = setup('about');
    const bars = container.querySelectorAll('[data-preview-toolbar]');
    for (const bar of Array.from(bars)) {
      const result = await axe.run(bar as HTMLElement, { rules: { 'color-contrast': { enabled: false } } });
      expect(result.violations.map((v) => v.id)).toEqual([]);
    }
  });
});
