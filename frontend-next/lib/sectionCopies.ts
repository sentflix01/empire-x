/**
 * Using a section more than once (design options, step 3; DECISIONS
 * 2026-12-30). The website stores a copy as an ordinary section of the same
 * type with `copy: 2`, `copy: 3` … Studio keeps one flat map of fields, so
 * there a copy has its own key and field names: "gallery~2" and
 * "galleryTitle~2". The level is enforced by
 * backend/lib/builderSectionRequirements.js, which has the same list of types.
 */
export const REPEATABLE_SECTIONS: ReadonlySet<string> = new Set([
  'free_text', 'items', 'services', 'gallery', 'pricing', 'team', 'faq', 'features', 'process', 'stats',
  'portfolio', 'before_after', 'video', 'cta', 'info_table', 'downloads', 'compare', 'journey', 'brands',
  'partners', 'caseStudies', 'awards', 'event_schedule',
]);
/** The most of one type on a website, the first one included. */
export const MAX_OF_ONE_SECTION = 5;

const COPY = /~([2-5])$/;

/** "gallery~2" → "gallery"; also for field names. Other keys are returned as they are. */
export const baseKey = (key: string): string => key.replace(COPY, '');
/** 1 for a section's first use, 2 for "gallery~2" … */
export const copyNumber = (key: string): number => Number(COPY.exec(key)?.[1] ?? 1);
export const copyKey = (key: string, n: number): string => (n > 1 ? `${key}~${n}` : key);
/** A stored section's name as Studio shows it: "Photos", or "Photos 2" for a copy. */
export const copyLabel = (label: string, copy: unknown): string => (Number(copy) > 1 ? `${label} ${Number(copy)}` : label);

/** The keys of the next free copies, first the section itself. */
function freeKey(taken: ReadonlySet<string>, type: string): string | null {
  for (let n = 1; n <= MAX_OF_ONE_SECTION; n += 1) if (!taken.has(copyKey(type, n))) return copyKey(type, n);
  return null;
}

/**
 * What Studio offers to add for a type: the type itself, its next copy when it
 * is on the page already, or null. A copy is offered only while the first is there.
 */
export function sectionToOffer(active: readonly string[], type: string, copiesOn: boolean): string | null {
  if (!active.includes(type)) return type;
  return copiesOn && REPEATABLE_SECTIONS.has(type) ? freeKey(new Set(active), type) : null;
}

/** Studio's keys for stored sections: the copy number they were saved with, or the next free one. */
export function keysFor(sections: ReadonlyArray<{ type: string; copy?: unknown }>): string[] {
  const taken = new Set<string>();
  const out = sections.map(({ type, copy }) => {
    if (!REPEATABLE_SECTIONS.has(type)) return type;
    const want = Number.isInteger(copy) && (copy as number) >= 2 && (copy as number) <= MAX_OF_ONE_SECTION ? copyKey(type, copy as number) : type;
    if (taken.has(want)) return null;
    taken.add(want);
    return want;
  });
  return out.map((key, i) => key ?? (() => {
    const free = freeKey(taken, sections[i].type) ?? sections[i].type;
    taken.add(free);
    return free;
  })());
}

/**
 * Takes a section off the page. When it is the first of its type and copies
 * stay, the first copy becomes the section itself, so what is left never needs
 * a higher level than it should. Their values change places: nothing is lost,
 * and adding the copy again brings the removed words back.
 */
export function withoutSection<T extends Record<string, unknown>>(active: string[], fields: T, key: string, fieldNames: readonly string[]): { active: string[]; fields: T } {
  const rest = active.filter((k) => k !== key);
  const heir = copyNumber(key) === 1 ? rest.filter((k) => baseKey(k) === key).sort()[0] : undefined;
  if (!heir) return { active: rest, fields };
  const pairs = [...fieldNames.map((f) => [f, copyKey(f, copyNumber(heir))]), ...['bg', 'bgPhoto', 'look', 'page'].map((k) => [`${key}.${k}`, `${heir}.${k}`])];
  const swapped = Object.fromEntries(pairs.flatMap(([a, b]) => [[a, fields[b]], [b, fields[a]]]));
  return { active: rest.map((k) => (k === heir ? key : k)), fields: { ...fields, ...swapped } };
}

/** A section type as one of its copies: its own key, field names and number, and Premium at least. */
export function asCopy<S extends { key: string; label: string; tier: string; fields: Array<{ key: string }> }>(sec: S, n: number): S {
  return { ...sec, key: copyKey(sec.key, n), label: `${sec.label} ${n}`, tier: sec.tier === 'freemium' ? 'premium' : sec.tier,
    fields: sec.fields.map((f) => ({ ...f, key: copyKey(f.key, n) })) };
}

/** Looks up a key in `find` (types by their own key), also when it is a copy. */
export function withCopies<S extends Parameters<typeof asCopy>[0]>(find: (type: string) => S | undefined): (key: string) => S | undefined {
  const made = new Map<string, S>();
  return (key) => {
    const type = baseKey(key);
    if (type === key) return find(key);
    const sec = REPEATABLE_SECTIONS.has(type) ? find(type) : undefined;
    if (!sec) return undefined;
    if (!made.has(key)) made.set(key, asCopy(sec, copyNumber(key)));
    return made.get(key);
  };
}

/** A stored section's values under Studio's names for `key`; the same object each time for the same section. */
const named = new WeakMap<object, { key: string; data: Record<string, unknown> }>();
export function studioData(key: string, section: Record<string, unknown>): Record<string, unknown> {
  const n = copyNumber(key);
  if (n === 1) return section;
  const known = named.get(section);
  if (known?.key === key) return known.data;
  const data = Object.fromEntries(Object.entries(section).map(([k, v]) => [k === 'type' ? k : copyKey(k, n), v]));
  named.set(section, { key, data });
  return data;
}
