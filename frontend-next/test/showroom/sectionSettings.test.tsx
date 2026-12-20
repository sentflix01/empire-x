/**
 * Settings on Studio's Live preview (Step 9 part 1, flag studio_inline_settings,
 * DECISIONS 2026-12-20): a section with switches, dates or opening hours gets a
 * Settings button in its toolbar that opens them with the form's controls; a
 * change goes to Studio as that field's new value. A sheet on the phone layout.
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
import { SECTION_TYPES } from '@/lib/builderSections';
import { settingsFields } from '@/lib/inlineSettings';

const DATA = { title: 'Selam Taxi', subtitle: 'Day and night', heroCall: true, aboutTitle: 'Our story', aboutDesc: 'Since 2010', offerTitle: '20% off', offerEnds: '2027-01-15' };
const SECTIONS = ['hero', 'about', 'offer'];

function setup(over: Partial<PreviewEditing> = {}) {
  const editing: PreviewEditing = {
    selectedKey: null, activeSections: SECTIONS,
    onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
    onSettingChange: vi.fn(), ...over,
  };
  const utils = render(<BuilderPreview formData={DATA} activeSections={SECTIONS} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />);
  return { editing, ...utils };
}
const toolbar = (name: RegExp) => screen.getByRole('toolbar', { name });

beforeEach(() => { Element.prototype.scrollIntoView = vi.fn(); });

describe('which fields are settings', () => {
  it('switches, dates and opening hours; words, photos and lists are changed on the page', () => {
    const keys = (k: string) => settingsFields(SECTION_TYPES.find((s) => s.key === k)?.fields).map((f) => f.key);
    expect(keys('hero')).toEqual(['heroCall', 'heroWhatsApp']);
    expect(keys('offer')).toEqual(['offerEnds']);
    expect(keys('hours')).toEqual(['openingHours']);
    expect(keys('inventory_catalog')).toEqual(['showStock']);
    expect(keys('about')).toEqual([]);
    expect(settingsFields(undefined)).toEqual([]);
  });
});

describe('Settings in a section toolbar', () => {
  it('only sections with settings get the button, named after the section', () => {
    setup();
    expect(within(toolbar(/^Top of your page/)).getByRole('button', { name: 'Settings for Top of your page' })).toBeInTheDocument();
    expect(within(toolbar(/^Today's offer/)).getByRole('button', { name: "Settings for Today's offer" })).toBeInTheDocument();
    expect(within(toolbar(/^About/)).queryByRole('button', { name: /^Settings for/ })).toBeNull();
  });

  it('no button without the flag (Studio leaves onSettingChange out)', () => {
    setup({ onSettingChange: undefined });
    expect(screen.queryByRole('button', { name: /^Settings for/ })).toBeNull();
  });

  it('opens the switches as the form shows them, with their state, and a change goes to Studio', async () => {
    const { editing } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Settings for Top of your page' }));
    const panel = await screen.findByTestId('section-settings');
    const call = within(panel).getByRole('switch', { name: 'Add a Call now button' });
    const whatsapp = within(panel).getByRole('switch', { name: 'Add a WhatsApp button' });
    expect(call).toHaveAttribute('aria-checked', 'true');
    expect(whatsapp).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(whatsapp);
    expect(editing.onSettingChange).toHaveBeenCalledWith('heroWhatsApp', true);
    expect(editing.onSelect).toHaveBeenCalledWith('hero');
    expect(screen.getByRole('dialog', { name: 'Settings: Top of your page' })).toBeInTheDocument();
    const results = await axe.run(screen.getByRole('dialog'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] });
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });

  it('a date: the offer\'s last day', async () => {
    const { editing } = setup();
    fireEvent.click(screen.getByRole('button', { name: "Settings for Today's offer" }));
    const panel = await screen.findByTestId('section-settings');
    const day = within(panel).getByLabelText('Last day');
    expect(day).toHaveValue('2027-01-15');
    fireEvent.change(day, { target: { value: '2027-01-31' } });
    expect(editing.onSettingChange).toHaveBeenCalledWith('offerEnds', '2027-01-31');
  });

  it('on the phone layout the settings open in a sheet with a title and a close button', async () => {
    setup({ settingsSheet: true });
    fireEvent.click(screen.getByRole('button', { name: 'Settings for Top of your page' }));
    const sheet = await screen.findByRole('dialog', { name: 'Settings: Top of your page' });
    expect(within(sheet).getByRole('switch', { name: 'Add a Call now button' })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });
});
