/**
 * Showroom Studio's template step browses the same subcategories as the
 * Business Type picker (owner, 25 Nov 2026), with "All" first.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import '@/lib/i18n';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams('step=2&category=Health%20%26%20Medical'),
}));
vi.mock('@/views/ShowroomCreate', () => ({ default: () => <div /> }));
vi.mock('@/components/showroom/BuilderPreview', () => ({ default: () => <div /> }));

import ShowroomWizard from '@/views/ShowroomWizard';

// jsdom has no scrolling.
Element.prototype.scrollTo = function scrollTo() {};
Object.defineProperty(window, 'matchMedia', {
  configurable: true,
  value: () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }),
});

const cardNames = () => screen.getAllByRole('button', { pressed: false }).map((b) => b.textContent ?? '');

describe('Studio template step groups', () => {
  it('shows all 30 templates first, then only the chosen group', () => {
    render(<ShowroomWizard />);
    const groups = screen.getByRole('group', { name: 'Groups in Health & Medical' });
    expect(within(groups).getByRole('radio', { name: 'All (30)' })).toBeChecked();
    expect(cardNames().filter((n) => n.includes('Dental Clinic'))).toHaveLength(1);
    expect(cardNames().some((n) => n.includes('Physiotherapy'))).toBe(true);

    fireEvent.click(within(groups).getByRole('radio', { name: 'Therapy & Mental Health (6)' }));
    expect(cardNames().some((n) => n.includes('Physiotherapy'))).toBe(true);
    expect(cardNames().some((n) => n.includes('Dental Clinic'))).toBe(false);
  });
});
