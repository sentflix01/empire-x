/**
 * starterMerge.ts
 *
 * How a reference pack (note/2026-12-10-reference-sites-review) changes a
 * type's Premium sections. A reference pack adds sections; it never drops one
 * by accident. Premium has no length limit, so every section the type had
 * stays, in its old place, unless the pack names it in `drop`. A list of
 * branches replaces the single map (each branch has its own directions).
 *
 * Starter samples are not merged: they are capped at five sections, so a
 * reference pack's Starter list is taken as written.
 */

export interface ReferenceSections {
  premium?: string[];
  /** Sections of the type's own Premium that this pack removes on purpose. */
  drop?: readonly string[];
}

export function mergePremium(own: readonly string[], ref: ReferenceSections | undefined): string[] {
  if (!ref) return [...own];
  if (!ref.premium) return own.filter((section) => !ref.drop?.includes(section));
  const out = [...ref.premium];
  const skip = new Set([...(ref.drop ?? []), ...(out.includes('branches') ? ['map'] : [])]);
  own.forEach((section, i) => {
    if (out.includes(section) || skip.has(section)) return;
    // Put it back after the nearest section that came before it in the old list.
    let at = 0;
    for (let j = i - 1; j >= 0; j -= 1) {
      const k = out.indexOf(own[j]);
      if (k >= 0) { at = k + 1; break; }
    }
    out.splice(at, 0, section);
  });
  return out;
}
