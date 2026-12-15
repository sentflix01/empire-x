import { describe, expect, it } from 'vitest';
import { DEFAULT_WEEK, unsetHoursSection } from '@/lib/openingHours';
import { getShowroomTemplateSamples } from '@/lib/showroomTemplateSamples';
import { serializeShowroomSections } from '@/lib/showroomSectionsCodec';

describe('Opening hours before publishing (300-type build run)', () => {
  it('finds an Opening hours section without days and times, and lets it through once set', () => {
    expect(unsetHoursSection([{ type: 'hero' }, { type: 'hours', hoursTitle: 'Opening hours' }])).toBe(true);
    expect(unsetHoursSection([{ type: 'hours', openingHours: DEFAULT_WEEK }])).toBe(false);
    expect(unsetHoursSection([{ type: 'hero' }])).toBe(false);
  });

  it("asks the owner of a template with Opening hours, such as a men's salon", () => {
    const premium = getShowroomTemplateSamples("Men's Salon", 'Beauty & Personal Care').find((s) => s.id === 'premium')!;
    const sections = serializeShowroomSections(premium.activeSections, premium.formData);
    expect(unsetHoursSection(sections)).toBe(true);
    expect(unsetHoursSection(serializeShowroomSections(premium.activeSections, { ...premium.formData, openingHours: DEFAULT_WEEK }))).toBe(false);
  });
});
