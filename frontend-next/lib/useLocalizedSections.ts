'use client';
/** The Studio section catalogue in the current language (see lib/sectionText.ts). */
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { SECTION_TYPES, type SectionType } from '@/lib/builderSections';
import { localizeSection } from '@/lib/sectionText';
import { withCopies } from '@/lib/sectionCopies';

export function useLocalizedSections(): {
  sections: SectionType[];
  getSection: (key: string) => SectionType | undefined;
} {
  const { t, i18n } = useTranslation();
  const lang = i18n?.language;
  const sections = useMemo(
    () => SECTION_TYPES.map((s) => localizeSection(s, t as never)),
    // The language is a dependency so the copy is rebuilt when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, lang],
  );
  const byKey = useMemo(() => new Map(sections.map((s) => [s.key, s])), [sections]);
  const getSection = useMemo(() => withCopies((type) => byKey.get(type)), [byKey]);
  return { sections, getSection };
}
