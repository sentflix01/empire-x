/**
 * The section blocks of a published website (rooms, tours, classes, cars,
 * homes, animals, farm forms, parcel tracking, quote and job forms) follow
 * the visitor's language, and fall back to English, never a raw key, for
 * anything not yet translated. Checked here on two shared pieces: the
 * "To send, add …" hint under every form and the tile box counter.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import i18n from '@/lib/i18n';
import MissingHint from '@/components/ui/MissingHint';
import TileBoxes from '@/components/construction/TileBoxes';

afterEach(async () => { i18n.removeResourceBundle('am', 'translation'); await i18n.changeLanguage('en'); });

describe('section blocks language', () => {
  it('reads the missing-field hint in Amharic, with the Amharic list separator', async () => {
    i18n.addResourceBundle('am', 'translation', {
      site: { missing: { prefix: 'ለመላክ {{items}} ያክሉ።', separator: '፣ ', name: 'ስምዎን', phone: 'ስልክ ቁጥር' } },
    }, true, true);
    await i18n.changeLanguage('am');
    const items = [i18n.t('site.missing.name'), i18n.t('site.missing.phone')];
    const { getByTestId } = render(<MissingHint items={items} />);
    expect(getByTestId('form-missing').textContent).toBe('ለመላክ ስምዎን፣ ስልክ ቁጥር ያክሉ።');
  });

  it('counts tile boxes in Amharic and falls back to English for words not yet translated', async () => {
    i18n.addResourceBundle('am', 'translation', {
      site: { tiles: { boxes_one: '{{count}} ሳጥን', boxes_other: '{{count}} ሳጥኖች' } },
    }, true, true);
    await i18n.changeLanguage('am');
    const { container, getByLabelText } = render(<TileBoxes m2PerBox={2} name="Granite 60x60" />);
    fireEvent.change(getByLabelText('Your floor area in m²'), { target: { value: '10' } });
    expect(container.querySelector('strong')?.textContent).toBe('6 ሳጥኖች');
    expect(container.textContent).toContain('of Granite 60x60, with 10% extra for cuts.');
    expect(container.textContent).not.toMatch(/site\.\w+/);
  });

  it('reads the same as before in English', async () => {
    await i18n.changeLanguage('en');
    const { getByTestId } = render(<MissingHint items={['your name', 'a phone number']} />);
    expect(getByTestId('form-missing').textContent).toBe('To send, add your name, a phone number.');
    const tiles = render(<TileBoxes m2PerBox={2} name="" />);
    fireEvent.change(tiles.getByLabelText('Your floor area in m²'), { target: { value: '1' } });
    expect(tiles.container.querySelector('strong')?.textContent).toBe('1 box');
  });
});
