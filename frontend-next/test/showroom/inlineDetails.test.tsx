/**
 * Step 5 part 2 (DECISIONS 2026-12-18, flag studio_inline_details): a click on
 * a section's phone, WhatsApp, email or social link opens a small box with the
 * form's own checks; empty ones and the video link get chips.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import React, { useState } from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockRejectedValue(new Error('offline')) }, apiFetch: vi.fn() }));
vi.mock('@/lib/socket', () => ({ getIO: () => null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
vi.mock('@/lib/api/entities', () => ({ entities: { Product: { filterPage: vi.fn().mockResolvedValue({ items: [] }), filter: vi.fn().mockResolvedValue([]) } } }));

import BuilderPreview from '@/components/showroom/BuilderPreview';
import type { PreviewEditing } from '@/components/showroom/studio/PreviewSectionFrame';
import { detailFields, findDetailElement } from '@/lib/inlineDetails';

class RO { observe() {} disconnect() {} unobserve() {} }
beforeEach(() => {
  (globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
  Element.prototype.scrollIntoView = vi.fn();
});

describe('detailFields and findDetailElement', () => {
  it('lists a section\'s phone, email and link fields, not its plain words', () => {
    const keys = detailFields('contact', { phone: '+251 91 122 3344' }).map((d) => `${d.key}:${d.rule.kind}`);
    expect(keys).toEqual(expect.arrayContaining(['phone:phone', 'email:email', 'whatsapp:phone']));
    expect(keys.some((k) => k.startsWith('address'))).toBe(false);
    expect(detailFields('contact', { phone: '+251 91 122 3344' }).find((d) => d.key === 'phone')?.value).toBe('+251 91 122 3344');
    expect(detailFields('hero', {})).toEqual([]);
    expect(detailFields('not-a-section', {})).toEqual([]);
  });

  it('finds the link that shows each value, by its address', () => {
    const root = document.createElement('div');
    root.innerHTML = `
      <a href="tel:+251911223344">Call</a>
      <a href="https://wa.me/251911223399">Chat</a>
      <a href="mailto:Hello@Example.com">Mail</a>
      <a href="https://facebook.com/selam">Facebook</a>
      <div id="tools"><a href="https://facebook.com/other">x</a></div>`;
    const [phone, email, whatsapp] = ['phone', 'email', 'whatsapp'].map((k) => detailFields('contact', {
      phone: '+251 91 122 3344', email: 'hello@example.com', whatsapp: '+251 91 122 3399',
    }).find((d) => d.key === k)!);
    expect(findDetailElement(root, phone)?.textContent).toBe('Call');
    expect(findDetailElement(root, whatsapp)?.textContent).toBe('Chat');
    expect(findDetailElement(root, email)?.textContent).toBe('Mail');
    const fb = detailFields('social', { facebook: 'https://facebook.com/selam' }).find((d) => d.key === 'facebook')!;
    expect(findDetailElement(root, fb)?.textContent).toBe('Facebook');
    const other = { ...fb, value: 'https://facebook.com/other' };
    expect(findDetailElement(root, other, root.querySelector('#tools'))).toBeNull();
    expect(findDetailElement(root, { ...fb, value: '' })).toBeNull();
  });
});

/** The preview with Studio's handler, kept in state like Studio does. */
function Harness({ onDetail, details = true, selected = 'contact', sections = ['contact'], start }: {
  onDetail: (k: string, v: string) => void; details?: boolean; selected?: string | null; sections?: string[]; start: Record<string, unknown>;
}) {
  const [data, setData] = useState<Record<string, unknown>>(start);
  const editing: PreviewEditing = {
    selectedKey: selected, activeSections: sections,
    onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
    onFieldChange: vi.fn(),
    onDetailChange: details ? (k, v) => { onDetail(k, v); setData((d) => ({ ...d, [k]: v })); } : undefined,
  };
  return <BuilderPreview formData={data} activeSections={sections} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />;
}

const CONTACT = { phone: '+251 91 122 3344', email: '', whatsapp: '', address: 'Bole, Addis Ababa' };
const phoneLink = () => document.querySelector<HTMLElement>('a[href^="tel:"]')!;

describe('contact details and links on the page', () => {
  it('a click on the phone link opens the box instead of following it', () => {
    const onDetail = vi.fn();
    render(<Harness onDetail={onDetail} start={CONTACT} />);
    const link = phoneLink();
    expect(link).toHaveAttribute('data-inline-detail', 'phone');
    expect(link).toHaveAttribute('aria-describedby');
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    act(() => { link.dispatchEvent(click); });
    expect(click.defaultPrevented).toBe(true);
    const box = screen.getByRole('dialog');
    const input = screen.getByRole('textbox', { name: 'Phone' });
    expect(box).toContainElement(input);
    expect(input).toHaveValue('+251 91 122 3344');
    expect(input).toHaveAttribute('type', 'tel');
    expect(input).toHaveFocus();
  });

  it('Enter saves a good number; the page link and focus follow it', () => {
    const onDetail = vi.fn();
    render(<Harness onDetail={onDetail} start={CONTACT} />);
    act(() => { fireEvent.click(phoneLink()); });
    const input = screen.getByRole('textbox', { name: 'Phone' });
    fireEvent.change(input, { target: { value: '+251 91 555 6677' } });
    act(() => { fireEvent.keyDown(input, { key: 'Enter' }); });
    expect(onDetail).toHaveBeenCalledWith('phone', '+251 91 555 6677');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(phoneLink().getAttribute('href')).toMatch(/2519155566 ?77|251915556677/);
    expect(phoneLink()).toHaveFocus();
    expect(screen.getByText('Phone saved.')).toBeInTheDocument();
  });

  it('a wrong number keeps the box open with a message and saves nothing', () => {
    const onDetail = vi.fn();
    render(<Harness onDetail={onDetail} start={CONTACT} />);
    act(() => { fireEvent.click(phoneLink()); });
    const input = screen.getByRole('textbox', { name: 'Phone' });
    fireEvent.change(input, { target: { value: 'call me' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onDetail).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent(/phone number/i);
    expect(input).toHaveAccessibleDescription(/phone number/i);
    fireEvent.change(input, { target: { value: 'call me again' } });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('Esc and Cancel leave it as it was; focus goes back to the link', () => {
    const onDetail = vi.fn();
    render(<Harness onDetail={onDetail} start={CONTACT} />);
    act(() => { fireEvent.click(phoneLink()); });
    fireEvent.change(screen.getByRole('textbox', { name: 'Phone' }), { target: { value: '+251 91 000 0000' } });
    act(() => { fireEvent.keyDown(screen.getByRole('textbox', { name: 'Phone' }), { key: 'Escape' }); });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(phoneLink()).toHaveFocus();
    act(() => { fireEvent.click(phoneLink()); });
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Cancel' })); });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onDetail).not.toHaveBeenCalled();
  });

  it('empty fields get "Add" chips on the chosen section; an empty save removes a detail', () => {
    const onDetail = vi.fn();
    const { rerender } = render(<Harness onDetail={onDetail} start={CONTACT} />);
    const group = screen.getByRole('group', { name: 'Contact details and links in Contact' });
    expect(group).toBeInTheDocument();
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Add Email' })); });
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toHaveAttribute('type', 'email');
    fireEvent.change(input, { target: { value: 'hello@selam.et' } });
    act(() => { fireEvent.keyDown(input, { key: 'Enter' }); });
    expect(onDetail).toHaveBeenLastCalledWith('email', 'hello@selam.et');
    expect(screen.queryByRole('button', { name: 'Add Email' })).toBeNull();
    // Now on the page: removing it brings the chip back.
    act(() => { fireEvent.click(document.querySelector<HTMLElement>('a[href^="mailto:"]')!); });
    expect(screen.getByText('Leave it empty and save to remove it.')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), { target: { value: '' } });
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });
    expect(onDetail).toHaveBeenLastCalledWith('email', '');
    expect(screen.getByText('Email removed.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Email' })).toBeInTheDocument();
    rerender(<Harness onDetail={onDetail} start={CONTACT} selected={null} />);
    expect(screen.queryByRole('group', { name: /Contact details and links/ })).toBeNull();
  });

  it('a bare link gets https://; a javascript: link is refused', () => {
    const onDetail = vi.fn();
    render(<Harness onDetail={onDetail} selected="social" sections={['social']} start={{ facebook: '' }} />);
    act(() => { fireEvent.click(screen.getByRole('button', { name: /^Add Facebook/ })); });
    const input = screen.getByRole('textbox', { name: /Facebook/ });
    fireEvent.change(input, { target: { value: 'javascript:alert(1)' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onDetail).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'facebook.com/selambakery' } });
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });
    expect(onDetail).toHaveBeenCalledWith('facebook', 'https://facebook.com/selambakery');
    expect(document.querySelector('a[href="https://facebook.com/selambakery"]')).toHaveAttribute('data-inline-detail', 'facebook');
  });

  it('the video link has no link on the page, so it gets a "Change" chip', () => {
    render(<Harness onDetail={vi.fn()} selected="video" sections={['video']} start={{ vidUrl: 'https://www.youtube.com/watch?v=abc123' }} />);
    const chip = screen.getByRole('button', { name: /^Change / });
    act(() => { fireEvent.click(chip); });
    expect(screen.getByRole('textbox')).toHaveValue('https://www.youtube.com/watch?v=abc123');
    act(() => { fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' }); });
    expect(screen.getByRole('button', { name: /^Change / })).toHaveFocus();
  });

  it('Tab and Shift+Tab stay in the box; it is a modal dialog named after the field', () => {
    render(<Harness onDetail={vi.fn()} start={CONTACT} />);
    act(() => { fireEvent.click(phoneLink()); });
    const box = screen.getByRole('dialog', { name: 'Phone' });
    expect(box).toHaveAttribute('aria-modal', 'true');
    const input = screen.getByRole('textbox', { name: 'Phone' });
    const save = screen.getByRole('button', { name: 'Save' });
    save.focus();
    fireEvent.keyDown(save, { key: 'Tab' });
    expect(input).toHaveFocus();
    fireEvent.keyDown(input, { key: 'Tab', shiftKey: true });
    expect(save).toHaveFocus();
  });

  it('when the page redraws a moment later, focus waits for it: removing a detail lands on its new chip', () => {
    // Studio hands the preview its words a moment later (useDeferredValue): the parent here holds the save back.
    function Late() {
      const [data, setData] = useState<Record<string, unknown>>({ ...CONTACT, email: 'hello@selam.et' });
      const [late, setLate] = useState<Record<string, unknown> | null>(null);
      const editing: PreviewEditing = {
        selectedKey: 'contact', activeSections: ['contact'],
        onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(), onFieldChange: vi.fn(),
        onDetailChange: (k, v) => setLate({ ...data, [k]: v }),
      };
      return (
        <>
          <button type="button" onClick={() => { if (late) setData(late); }}>redraw</button>
          <BuilderPreview formData={data} activeSections={['contact']} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />
        </>
      );
    }
    render(<Late />);
    act(() => { fireEvent.click(document.querySelector<HTMLElement>('a[href^="mailto:"]')!); });
    fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), { target: { value: '' } });
    act(() => { fireEvent.keyDown(screen.getByRole('textbox', { name: 'Email' }), { key: 'Enter' }); });
    // Not redrawn yet: focus is not moved to the old link that is about to go.
    expect(document.querySelector('a[href^="mailto:"]')).not.toHaveFocus();
    act(() => { screen.getByRole('button', { name: 'redraw' }).click(); });
    expect(screen.getByRole('button', { name: 'Add Email' })).toHaveFocus();
  });

  it('the chips sit below the section in the page flow, never over its content', () => {
    render(<Harness onDetail={vi.fn()} start={CONTACT} />);
    const row = document.querySelector('[data-add-chips]')!;
    expect(row.className).not.toMatch(/\babsolute\b/);
  });

  it('with the flag off, links are left alone and there are no chips', () => {
    render(<Harness onDetail={vi.fn()} details={false} start={CONTACT} />);
    expect(phoneLink()).not.toHaveAttribute('data-inline-detail');
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    act(() => { phoneLink().dispatchEvent(click); });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('group', { name: /Contact details and links/ })).toBeNull();
  });
});
