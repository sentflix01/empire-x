/**
 * "Start from scratch" must publish on Free without removing anything (browser
 * check, 23 Dec 2026: nine of ten categories started with a page that needed Premium).
 */
import { describe, expect, it } from 'vitest';
import { CATEGORY_DEFAULT_SECTIONS, SCRATCH_SECTIONS, getSectionType } from '@/lib/builderSections';
import { getSectionPlanRequirement } from '@/lib/sectionPlanRequirement';

describe('start from scratch', () => {
  it('covers every category', () => {
    expect(Object.keys(SCRATCH_SECTIONS).sort()).toEqual(Object.keys(CATEGORY_DEFAULT_SECTIONS).sort());
  });

  it.each(Object.entries(SCRATCH_SECTIONS))('%s fits Free', (_category, keys) => {
    for (const key of keys) expect(getSectionType(key), key).toBeTruthy();
    expect(new Set(keys).size).toBe(keys.length);
    expect(getSectionPlanRequirement(keys).tier).toBe('freemium');
  });

  it.each(Object.entries(CATEGORY_DEFAULT_SECTIONS))('suggested sections of %s never need Pro', (_category, keys) => {
    expect(getSectionPlanRequirement(keys).tier).not.toBe('pro');
  });
});
