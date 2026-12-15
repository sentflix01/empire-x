/**
 * A published website follows the visitor's language for the words the app
 * adds (default titles, buttons, notices), keeps the owner's own words as
 * typed, and falls back to English for anything not yet translated, so a
 * visitor never sees a raw translation key.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import i18n from '@/lib/i18n';

vi.mock('@/lib/api/client', () => ({ apiFetch: vi.fn(), default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));

import SectionRenderer from '@/components/showroom/SectionRenderer';

afterEach(async () => { i18n.removeResourceBundle('am', 'translation'); await i18n.changeLanguage('en'); });

const newsletter = { type: 'newsletter' };
const beforeAfter = { type: 'before_after', baTitle: 'Our kitchen work', baPairs: [{ label: 'Kitchen' }] };

describe('published website language', () => {
  it('shows the app words in Amharic and keeps the owner words as typed', async () => {
    i18n.addResourceBundle('am', 'translation', {
      site: {
        section: { newsTitle: 'መረጃ ያግኙ', subscribe: 'ይመዝገቡ', before: 'በፊት' },
        news: { label: 'የኢሜይል አድራሻ' },
      },
    }, true, true);
    await i18n.changeLanguage('am');

    const news = render(<SectionRenderer section={newsletter as never} sectionIndex={0} profile={{}} preview />);
    expect(news.getByRole('heading', { name: 'መረጃ ያግኙ' })).toBeInTheDocument();
    expect(news.getByRole('button', { name: /ይመዝገቡ/ })).toBeInTheDocument();
    expect(news.getByLabelText('የኢሜይል አድራሻ')).toBeInTheDocument();
    // Not translated yet: English, never the key.
    expect(news.container.textContent).toContain('Sign-ups start once your website is published.');
    expect(news.container.textContent).not.toMatch(/site\.\w+/);
    news.unmount();

    const ba = render(<SectionRenderer section={beforeAfter as never} sectionIndex={1} profile={{}} />);
    expect(ba.getByRole('heading', { name: 'Our kitchen work' })).toBeInTheDocument();
    expect(ba.getAllByText('በፊት').length).toBeGreaterThan(0);
    expect(ba.getAllByText('After').length).toBeGreaterThan(0);
    expect(ba.container.textContent).not.toMatch(/site\.\w+/);
  });

  it('reads the same as before in English', async () => {
    await i18n.changeLanguage('en');
    const { getByRole, getByLabelText } = render(<SectionRenderer section={newsletter as never} sectionIndex={0} profile={{}} preview />);
    expect(getByRole('heading', { name: 'Stay Updated' })).toBeInTheDocument();
    expect(getByRole('button', { name: /Subscribe/ })).toBeInTheDocument();
    expect(getByLabelText('Email address')).toBeInTheDocument();
  });
});
