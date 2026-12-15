import { describe, expect, it } from 'vitest';
import { SECTION_TYPES } from '@/lib/builderSections';
import { SECTION_GROUPS } from '@/components/showroom/studio/SectionsPanel';

// A section type that is in no group cannot be added from Sections, so once an
// owner removes it (for example "Rooms & booking" on a hotel site) it is gone.
describe('Studio Sections panel groups', () => {
  it('offers every section type in one of the Add groups', () => {
    const grouped = new Set(SECTION_GROUPS.flatMap((g) => g.keys));
    const missing = SECTION_TYPES.map((s) => s.key).filter((k) => !grouped.has(k));
    expect(missing).toEqual([]);
  });

  it('lists each section type in only one group', () => {
    const keys = SECTION_GROUPS.flatMap((g) => g.keys);
    expect(keys.length).toBe(new Set(keys).size);
  });
});
