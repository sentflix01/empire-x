/**
 * Step 6 part 2 (DECISIONS 2026-12-19, flag studio_words_menu): a "Words"
 * button in each section's toolbar opens a menu of the section's words and
 * links; each entry opens the box a click or chip opens, and focus comes back
 * to the button when that box closes.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act, waitFor, within } from '@testing-library/react';
import React, { useState } from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockRejectedValue(new Error('offline')) }, apiFetch: vi.fn() }));
vi.mock('@/lib/socket', () => ({ getIO: () => null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
vi.mock('@/lib/api/entities', () => ({ entities: { Product: { filterPage: vi.fn().mockResolvedValue({ items: [] }), filter: vi.fn().mockResolvedValue([]) } } }));

import BuilderPreview from '@/components/showroom/BuilderPreview';
import type { PreviewEditing } from '@/components/showroom/studio/PreviewSectionFrame';

class RO { observe() {} disconnect() {} unobserve() {} }
beforeEach(() => {
  (globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
  Element.prototype.scrollIntoView = vi.fn();
});

function Harness({ sections, start, menu = true, onEdit = vi.fn(), lists = false }: {
  sections: string[]; start: Record<string, unknown>; menu?: boolean; onEdit?: (k: string, o: HTMLElement | null) => void; lists?: boolean;
}) {
  const [data, setData] = useState<Record<string, unknown>>(start);
  const set = (k: string, v: unknown) => setData((d) => ({ ...d, [k]: v }));
  const editing: PreviewEditing = {
    selectedKey: sections[0], activeSections: sections,
    onSelect: vi.fn(), onEdit, onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
    onFieldChange: set, onFieldRevert: set, onFieldStandIn: set, onTypingStart: vi.fn(),
    onDetailChange: set, addWords: true, wordsMenu: menu,
    ...(lists ? { listText: true, onListChange: set } : {}),
  };
  return (
    <>
      <output data-testid="data">{JSON.stringify(data)}</output>
      <BuilderPreview formData={data} activeSections={sections} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />
    </>
  );
}

const HERO = { title: 'Selam Bakery', subtitle: '', cta: 'See our bread' };
const CONTACT = { phone: '+251 91 122 3344', email: '', whatsapp: '', address: 'Bole, Addis Ababa' };
const words = () => screen.getByRole('button', { name: /^Words and links in / });
const open = () => act(() => { fireEvent.keyDown(words(), { key: 'Enter' }); });
const items = () => screen.getAllByRole('menuitem').map((m) => m.textContent);

describe('the Words menu', () => {
  it('lists the section\'s words in the form\'s order: words, "Add …" for empty ones', () => {
    render(<Harness sections={['hero']} start={HERO} />);
    expect(words()).toHaveAttribute('aria-haspopup', 'menu');
    open();
    expect(screen.getByRole('menu')).toBeInTheDocument();
    const list = items();
    expect(list[0]).toMatch(/^Business name.*Selam Bakery/);
    expect(list.some((x) => /^Add One line about you/.test(x ?? ''))).toBe(true);
    expect(list.some((x) => /See our bread/.test(x ?? ''))).toBe(true);
  });

  it('choosing words opens the typing box over them; Esc gives focus back to the Words button', async () => {
    render(<Harness sections={['hero']} start={HERO} />);
    open();
    act(() => { fireEvent.click(screen.getAllByRole('menuitem')[0]); });
    const box = await screen.findByRole('textbox', { name: /Business name, typing on the page/ });
    await waitFor(() => expect(box).toHaveFocus());
    expect(box).toHaveValue('Selam Bakery');
    fireEvent.change(box, { target: { value: 'Selam Cakes' } });
    act(() => { fireEvent.keyDown(box, { key: 'Escape' }); });
    expect(screen.getByTestId('data')).toHaveTextContent('"title":"Selam Bakery"');
    await waitFor(() => expect(words()).toHaveFocus());
  });

  it('"Add …" opens the empty box; Enter keeps the words and focus comes back to the button', async () => {
    render(<Harness sections={['hero']} start={HERO} />);
    open();
    act(() => { fireEvent.click(screen.getByRole('menuitem', { name: /^Add One line about you/ })); });
    const box = await screen.findByRole('textbox', { name: /One line about you, typing on the page/ });
    expect(box).toHaveValue('');
    fireEvent.change(box, { target: { value: 'Fresh every morning' } });
    act(() => { fireEvent.keyDown(box, { key: 'Enter' }); });
    expect(screen.getByTestId('data')).toHaveTextContent('"subtitle":"Fresh every morning"');
    await waitFor(() => expect(words()).toHaveFocus());
  });

  it('contact details open their box; empty ones say "Add"; Esc gives focus back to the button', async () => {
    render(<Harness sections={['contact']} start={CONTACT} />);
    open();
    const list = items();
    expect(list.some((x) => /^Phone.*\+251 91 122 3344/.test(x ?? ''))).toBe(true);
    expect(list.some((x) => /^Add Email/.test(x ?? ''))).toBe(true);
    act(() => { fireEvent.click(screen.getByRole('menuitem', { name: /^Phone/ })); });
    const input = await screen.findByRole('textbox', { name: 'Phone' });
    await waitFor(() => expect(input).toHaveFocus());
    act(() => { fireEvent.keyDown(input, { key: 'Escape' }); });
    await waitFor(() => expect(words()).toHaveFocus());
  });

  it('words the section does not show on their own open the form at the section', async () => {
    const onEdit = vi.fn();
    render(<Harness sections={['team']} start={{ teamTitle: 'Our people', members: [] }} onEdit={onEdit} />);
    open();
    const entry = screen.getByRole('menuitem', { name: /^Section heading/ });
    expect(entry).toHaveTextContent('Not shown on its own here: opens the form');
    act(() => { fireEvent.click(entry); });
    await waitFor(() => expect(onEdit).toHaveBeenCalledWith('team', words()));
  });

  it('each list entry has its own Words menu with its words; choosing one types over it there', async () => {
    const ITEMS = [{ name: 'Linen shirt', desc: 'Sizes S–XXL', price: '500 ETB' }, { name: 'Scarf', price: '300 ETB' }];
    render(<Harness sections={['items']} start={{ itemsTitle: 'Things', items: ITEMS }} lists />);
    const bar = screen.getByRole('toolbar', { name: 'Item: Scarf' });
    const btn = within(bar).getByRole('button', { name: 'Words in Scarf' });
    act(() => { fireEvent.keyDown(btn, { key: 'Enter' }); });
    const list = items();
    expect(list.some((x) => /^Name.*Scarf/.test(x ?? ''))).toBe(true);
    expect(list.some((x) => /300 ETB/.test(x ?? ''))).toBe(true);
    expect(list.some((x) => /Linen shirt|500 ETB/.test(x ?? ''))).toBe(false); // only this entry's words
    act(() => { fireEvent.click(screen.getByRole('menuitem', { name: /300 ETB/ })); });
    const box = await screen.findByRole('textbox', { name: /typing on the page/ });
    expect(box).toHaveValue('300 ETB');
    fireEvent.change(box, { target: { value: '350 ETB' } });
    act(() => { fireEvent.keyDown(box, { key: 'Enter' }); });
    expect(screen.getByTestId('data')).toHaveTextContent('"price":"350 ETB"');
    expect(screen.getByTestId('data')).toHaveTextContent('"price":"500 ETB"');
    await waitFor(() => expect(within(screen.getByRole('toolbar', { name: 'Item: Scarf' })).getByRole('button', { name: 'Words in Scarf' })).toHaveFocus());
  });

  it('with the flag off there is no Words button', () => {
    render(<Harness sections={['hero']} start={HERO} menu={false} />);
    expect(screen.queryByRole('button', { name: /^Words and links in / })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Words in / })).toBeNull();
  });
});
