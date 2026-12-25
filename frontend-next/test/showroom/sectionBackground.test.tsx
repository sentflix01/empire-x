/** The background an owner chooses for a section (design options, step 1; DECISIONS 2026-12-25). */
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import '@/lib/i18n';

const flag = vi.hoisted(() => ({ on: true }));
vi.mock('@/lib/useFeatureFlag', async (orig) => ({ ...(await orig<object>()), useFeatureFlag: (route: string, fallback = true) => (route === 'section-backgrounds' ? flag.on : fallback) }));

import SectionRenderer from '@/components/showroom/SectionRenderer';
import BackgroundField from '@/components/showroom/BackgroundField';
import { getSectionPlanRequirement } from '@/lib/sectionPlanRequirement';

const about = { type: 'about', aboutTitle: 'Our story', aboutDesc: 'Since 1990.' };
const show = (section: Record<string, unknown>) => render(<SectionRenderer section={section} sectionIndex={0} />).container;
beforeEach(() => { flag.on = true; });

describe('the website', () => {
  it('draws a colour behind the section, and nothing extra when it is as designed', () => {
    const box = show({ ...about, bg: 'green' }).querySelector('[data-section-bg]')!;
    expect(box.getAttribute('data-section-bg')).toBe('green');
    expect(box.className).toContain('bg-success-subtle');
    expect(box.querySelector('#section-0')).toBeTruthy();
    expect(show(about).querySelector('[data-section-bg]')).toBeNull();
    expect(show({ ...about, bg: 'url(x)' }).querySelector('[data-section-bg]')).toBeNull();
  });

  it('puts the words on a plain panel over a photo, and waits for the photo', () => {
    const box = show({ ...about, bg: 'photo', bgPhoto: 'https://cdn.test/a.jpg' });
    expect(box.querySelector('[data-section-bg="photo"] img')?.getAttribute('alt')).toBe('');
    expect(box.querySelector('[data-section-panel]')?.className).toContain('bg-card');
    expect(show({ ...about, bg: 'photo' }).querySelector('[data-section-bg]')).toBeNull();
  });

  it('leaves the top of the page alone, and everything while the switch is off', () => {
    expect(show({ type: 'hero', title: 'Selam', bg: 'green' }).querySelector('[data-section-bg]')).toBeNull();
    flag.on = false;
    expect(show({ ...about, bg: 'green' }).querySelector('[data-section-bg]')).toBeNull();
  });
});

describe('Studio', () => {
  it('offers named backgrounds; a photo is marked Premium and asks for one', () => {
    const onChange = vi.fn();
    const { rerender } = render(<BackgroundField secKey="about" bg={undefined} photo={undefined} onChange={onChange} />);
    expect((screen.getByRole('radio', { name: 'As designed' }) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Sand' }));
    expect(onChange).toHaveBeenLastCalledWith('about.bg', 'sand');
    expect(screen.queryByLabelText('Background photo')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /^Photo Premium$/ }));
    expect(onChange).toHaveBeenLastCalledWith('about.bg', 'photo');
    rerender(<BackgroundField secKey="about" bg="photo" photo="" onChange={onChange} />);
    expect(screen.getByLabelText('Background photo')).toBeTruthy();
  });

  it('has no choice for sections with their own colours', () => {
    const { container } = render(<BackgroundField secKey="hero" bg={undefined} photo={undefined} onChange={vi.fn()} />);
    expect(container.innerHTML).toBe('');
  });

  it('says a photo needs Premium, but not a colour, an unfinished photo or a section taken off the page', () => {
    const need = (keys: string[], fields: Record<string, unknown>) => getSectionPlanRequirement(keys, null, fields).tier;
    const photo = { 'about.bg': 'photo', 'about.bgPhoto': 'https://cdn.test/a.jpg' };
    expect(need(['hero', 'about'], photo)).toBe('premium');
    expect(need(['hero', 'about', 'rooms'], photo)).toBe('pro');
    expect(need(['hero'], photo)).toBe('freemium');
    expect(need(['hero', 'about'], { 'about.bg': 'photo' })).toBe('freemium');
    expect(need(['hero', 'about'], { 'about.bg': 'blue' })).toBe('freemium');
  });
});
