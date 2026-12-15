/**
 * The builder form follows the chosen language (section names, field labels),
 * while the field rules keep working: a "YouTube link" field is still checked
 * as a link when its label is shown in Amharic, because the rules read the
 * catalogue's English label, not the translation.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import i18n from '@/lib/i18n';

vi.mock('@/lib/api/client', () => ({ apiFetch: vi.fn(), default: { get: vi.fn() } }));
vi.mock('@/lib/useFeatureFlag', () => ({ useFeatureFlag: () => true }));

import BuilderForm from '@/components/showroom/BuilderForm';

afterEach(async () => { i18n.removeResourceBundle('am', 'translation'); await i18n.changeLanguage('en'); });

describe('builder form language', () => {
  it('shows translated section and field names, and still checks a link field as a link', async () => {
    i18n.addResourceBundle('am', 'translation', {
      builder: {
        sections: { video: { label: 'ቪዲዮ ክፍል', fields: { vidUrl: { label: 'የዩቲዩብ አድራሻ' } } } },
        rules: { fullUrl: 'ሙሉውን የድር አድራሻ ያስገቡ።' },
      },
    }, true, true);
    await i18n.changeLanguage('am');
    render(<BuilderForm activeSections={['video']} formData={{ vidUrl: 'hello' }} onChange={() => {}} />);

    expect(screen.getByText('ቪዲዮ ክፍል')).toBeInTheDocument();
    const input = screen.getByLabelText('የዩቲዩብ አድራሻ');
    expect(input).toHaveAttribute('type', 'url');
    fireEvent.blur(input);
    expect(screen.getByText('ሙሉውን የድር አድራሻ ያስገቡ።')).toBeInTheDocument();
  });

  it('reads the same as before in English', async () => {
    await i18n.changeLanguage('en');
    render(<BuilderForm activeSections={['video']} formData={{}} onChange={() => {}} />);
    expect(screen.getByLabelText('YouTube link')).toHaveAttribute('type', 'url');
  });
});
