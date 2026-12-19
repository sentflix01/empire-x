/**
 * Photos on the page in Studio's Live preview (DECISIONS 2026-12-18, Step 2
 * part 2, flag studio_inline_photos): each photo of the chosen or pointed-at
 * section has Change photo (same checks and upload as the form) and Remove
 * (asks first); the photo is saved through the same field as the form.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import React from 'react';

vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn().mockRejectedValue(new Error('offline')) }, apiFetch: vi.fn() }));
vi.mock('@/lib/socket', () => ({ getIO: () => null }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));
vi.mock('@/lib/api/entities', () => ({ entities: { Product: { filterPage: vi.fn().mockResolvedValue({ items: [] }) } } }));
const upload = vi.hoisted(() => ({ uploadFile: vi.fn() }));
vi.mock('@/lib/uploadFile', () => upload);

import BuilderPreview from '@/components/showroom/BuilderPreview';
import type { PreviewEditing } from '@/components/showroom/studio/PreviewSectionFrame';
import { findPhotoElements, photoFileProblem, photoSlots, slotValue, PHOTO_MAX_BYTES } from '@/lib/inlinePhotos';

class RO { observe() {} disconnect() {} unobserve() {} }
const realRect = Element.prototype.getBoundingClientRect;

beforeEach(() => {
  (globalThis as unknown as { ResizeObserver: typeof RO }).ResizeObserver = RO;
  Element.prototype.scrollIntoView = vi.fn();
  // jsdom has no layout: give every element a size so photos count as shown.
  Element.prototype.getBoundingClientRect = function () { return { x: 0, y: 0, left: 0, top: 0, right: 200, bottom: 120, width: 200, height: 120, toJSON() {} } as DOMRect; };
  upload.uploadFile.mockReset();
});
afterEach(() => { Element.prototype.getBoundingClientRect = realRect; });

const ITEMS = [{ name: 'Linen shirt', price: '1,900 ETB', photo: 'https://cdn.example.test/shirt.jpg' }, { name: 'Scarf', price: '500 ETB' }];

describe('which photos and where they are saved', () => {
  it('lists a section\'s own photos and the photos of its list entries', () => {
    expect(photoSlots('hero', { heroImage: 'https://cdn.example.test/shop.jpg' })).toEqual([
      expect.objectContaining({ field: 'heroImage', url: 'https://cdn.example.test/shop.jpg' }),
    ]);
    expect(photoSlots('hero', { heroImage: '' })).toEqual([]);
    const items = photoSlots('items', { items: ITEMS });
    expect(items).toEqual([expect.objectContaining({ field: 'items', index: 0, url: 'https://cdn.example.test/shirt.jpg' })]);
  });

  it('saves a list photo by changing only that entry', () => {
    const [slot] = photoSlots('items', { items: ITEMS });
    const next = slotValue(slot, { items: ITEMS }, 'https://cdn.example.test/new.jpg') as typeof ITEMS;
    expect(next[0]).toEqual({ ...ITEMS[0], photo: 'https://cdn.example.test/new.jpg' });
    expect(next[1]).toBe(ITEMS[1]);
    expect(ITEMS[0].photo).toBe('https://cdn.example.test/shirt.jpg');
    expect(slotValue({ field: 'heroImage' }, {}, 'b')).toBe('b');
  });

  it('finds the picture through the image optimizer\'s address, outside the toolbar', () => {
    document.body.innerHTML = `<div id="root"><div id="bar"><img src="https://cdn.example.test/shirt.jpg"></div>
      <img id="a" src="/_next/image?url=${encodeURIComponent('https://cdn.example.test/shirt.jpg')}&w=640&q=75"></div>`;
    const found = findPhotoElements(document.getElementById('root')!, photoSlots('items', { items: ITEMS }), document.getElementById('bar'));
    expect(found.map((f) => f.img.id)).toEqual(['a']);
  });

  it('checks files as the form does: photos only, 10 MB at most', () => {
    expect(photoFileProblem(new File(['x'], 'a.txt', { type: 'text/plain' }))).toBe('studio.photo.wrongType');
    const big = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
    Object.defineProperty(big, 'size', { value: PHOTO_MAX_BYTES + 1 });
    expect(photoFileProblem(big)).toBe('studio.photo.tooBig');
    expect(photoFileProblem(new File(['x'], 'a.png', { type: 'image/png' }))).toBeNull();
  });
});

function setup(selectedKey: string | null, sections: string[], data: Record<string, unknown>, withPhotos = true) {
  const editing: PreviewEditing = {
    selectedKey, activeSections: sections,
    onSelect: vi.fn(), onEdit: vi.fn(), onMove: vi.fn(), onRemove: vi.fn(), onAddAfter: vi.fn(),
    onPhotoChange: withPhotos ? vi.fn() : undefined,
  };
  const utils = render(<BuilderPreview formData={data} activeSections={sections} mode="desktop" showWhatsapp={false} fontFamily="Inter" editing={editing} />);
  return { editing, ...utils };
}
const HERO = { title: 'Selam Bakery', subtitle: 'Fresh bread', cta: 'See', heroImage: 'https://cdn.example.test/shop.jpg' };

describe('changing photos on the page', () => {
  it('the chosen section\'s photo has Change photo and Remove; another section shows them on pointing', () => {
    const { container } = setup('hero', ['hero', 'items'], { ...HERO, itemsTitle: 'Things', items: ITEMS });
    const hero = container.querySelector('[data-preview-section="hero"]') as HTMLElement;
    expect(within(hero).getByRole('button', { name: 'Change photo: Background photo' })).toBeInTheDocument();
    expect(within(hero).getByRole('button', { name: 'Remove photo: Background photo' })).toBeInTheDocument();
    const items = container.querySelector('[data-preview-section="items"]') as HTMLElement;
    expect(within(items).queryByRole('button', { name: /^Change photo/ })).toBeNull();
    fireEvent.mouseEnter(items);
    expect(within(items).getByRole('button', { name: 'Change photo: Linen shirt' })).toBeInTheDocument();
    fireEvent.mouseLeave(items);
    expect(within(items).queryByRole('button', { name: /^Change photo/ })).toBeNull();
  });

  it('Change photo uploads the picked picture and saves it to the same field as the form', async () => {
    upload.uploadFile.mockResolvedValue('https://cdn.example.test/new.jpg');
    const { editing } = setup('hero', ['hero'], HERO);
    fireEvent.click(screen.getByRole('button', { name: 'Change photo: Background photo' }));
    expect(editing.onSelect).toHaveBeenCalledWith('hero'); // keeps the buttons while the picker is open
    const file = new File(['png'], 'shop.png', { type: 'image/png' });
    fireEvent.change(screen.getByTestId('inline-photo-input'), { target: { files: [file] } });
    await waitFor(() => expect(editing.onPhotoChange).toHaveBeenCalledWith('heroImage', 'https://cdn.example.test/new.jpg'));
    expect(upload.uploadFile).toHaveBeenCalledWith(file);
  });

  it('a file that is not a photo is refused with the form\'s message, and nothing uploads', async () => {
    const { editing } = setup('hero', ['hero'], HERO);
    fireEvent.click(screen.getByRole('button', { name: 'Change photo: Background photo' }));
    fireEvent.change(screen.getByTestId('inline-photo-input'), { target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a photo (JPG, PNG or WebP).');
    expect(upload.uploadFile).not.toHaveBeenCalled();
    expect(editing.onPhotoChange).not.toHaveBeenCalled();
  });

  it('Remove asks first; Remove photo empties only that photo (a list entry keeps its name and price)', async () => {
    const { editing } = setup('items', ['items'], { itemsTitle: 'Things', items: ITEMS });
    fireEvent.click(screen.getByRole('button', { name: 'Remove photo: Linen shirt' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Remove this photo (Linen shirt)?');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(editing.onPhotoChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove photo: Linen shirt' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove photo' }));
    expect(editing.onPhotoChange).toHaveBeenCalledWith('items', [{ ...ITEMS[0], photo: '' }, ITEMS[1]]);
  });

  it('on a narrow section (a phone) the photo buttons go below the section toolbar, not under it', () => {
    // Every box here is 200 by 120 at the top-left: the toolbar covers the photo's corner.
    setup('hero', ['hero'], HERO);
    const place = document.querySelector<HTMLElement>('[data-inline-photo]')!;
    expect(place.style.top).toBe('124px'); // the toolbar's bottom (120) - 4 + 8
    // A 200 px photo is narrow: Change photo shows its icon only, and keeps its full name.
    const change = screen.getByRole('button', { name: 'Change photo: Background photo' });
    expect(change).toHaveTextContent('');
    expect(change).toHaveAttribute('title', 'Change photo: Background photo');
  });

  it('on a wide section the photo buttons stay in the photo\'s corner, clear of the toolbar on the right', () => {
    Element.prototype.getBoundingClientRect = function (this: Element) {
      const bar = this.hasAttribute('data-preview-toolbar');
      return (bar
        ? { x: 900, y: 8, left: 900, top: 8, right: 1190, bottom: 46, width: 290, height: 38 }
        : { x: 0, y: 0, left: 0, top: 0, right: 1200, bottom: 600, width: 1200, height: 600 }) as DOMRect;
    };
    setup('hero', ['hero'], HERO);
    expect(document.querySelector<HTMLElement>('[data-inline-photo]')!.style.top).toBe('8px');
    expect(screen.getByRole('button', { name: 'Change photo: Background photo' })).toHaveTextContent('Change photo');
  });

  it('flag off: no photo buttons', () => {
    setup('hero', ['hero'], HERO, false);
    expect(screen.queryByRole('button', { name: /^Change photo/ })).toBeNull();
  });
});
