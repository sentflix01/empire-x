/**
 * Studio follows the chosen language. Approved Amharic shows in Amharic, and
 * any text without an approved translation yet falls back to English, never
 * to a raw key such as "studio.source.title".
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import i18n from '@/lib/i18n';

vi.mock('@/lib/api/client', () => ({ apiFetch: vi.fn() }));

import ExternalDataSourcePanel from '@/components/showroom/ExternalDataSourcePanel';

afterEach(async () => { i18n.removeResourceBundle('am', 'translation'); await i18n.changeLanguage('en'); });

// Saved before external data became Enterprise only; new sources cannot be added (DECISIONS 2026-12-22).
const source = {
  id: 'src-1', showroom_id: 's1', section_key: 'menu', url: '', auth_method: 'none' as const,
  ttl_seconds: 300, is_enabled: true, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z',
};

describe('Studio language', () => {
  it('shows approved Amharic, falls back to English for the rest, and never shows a raw key', async () => {
    i18n.addResourceBundle('am', 'translation', {
      studio: { source: { title: 'የውጭ የመረጃ ምንጭ', urlRequired: 'URL ያስፈልጋል' } },
    }, true, true);
    await i18n.changeLanguage('am');
    const { container } = render(<ExternalDataSourcePanel showroomId="s1" sectionKey="menu" sectionLabel="Menu" existingSource={source} />);

    expect(screen.getByText('የውጭ የመረጃ ምንጭ')).toBeInTheDocument();
    // Not approved in Amharic yet: English, not the key.
    expect(screen.getByRole('button', { name: 'Update Source' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'No Authentication' })).toBeInTheDocument();

    // Messages set inside handlers follow the language too.
    fireEvent.click(screen.getByRole('button', { name: 'Update Source' }));
    expect(await screen.findByText('URL ያስፈልጋል')).toBeInTheDocument();

    expect(container.textContent).not.toMatch(/studio\.\w/);
  });

  // DECISIONS 2026-12-22: the data is not on published sites yet.
  it('says that visitors do not see external data yet', () => {
    render(<ExternalDataSourcePanel showroomId="s1" sectionKey="menu" sectionLabel="Menu" />);
    expect(screen.getByRole('note')).toHaveTextContent('for Enterprise businesses only. Visitors do not see this data yet.');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
