/**
 * Every section an owner can have is in Studio's "Add a section" catalogue
 * (300-type build run, 11 Dec 2026: 20 sections, among them Request a quote,
 * Rooms & booking and Classes, could only come from a template and could not
 * be added back once removed).
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import SectionsPanel, { SECTION_GROUPS } from '@/components/showroom/studio/SectionsPanel';
import { SECTION_TYPES } from '@/lib/builderSections';

describe('Studio section catalogue', () => {
  it('lists every section type exactly once', () => {
    const listed = SECTION_GROUPS.flatMap((g) => g.keys);
    expect(new Set(listed).size).toBe(listed.length);
    expect([...listed].sort()).toEqual(SECTION_TYPES.map((s) => s.key).sort());
  });

  it('offers Request a quote, Rooms & booking and Classes to add', () => {
    render(<SectionsPanel activeSections={['hero']} onToggle={() => {}} onMove={() => {}} completion={0} plan={{ label: 'Free', price: 0, tier: 'freemium' }} />);
    for (const label of ['Request a quote', 'Rooms & booking', 'Classes & courses', 'Licences & certificates', 'Delivery options']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
  });
});
