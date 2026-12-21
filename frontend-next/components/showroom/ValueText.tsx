/**
 * Facts drawn so each value is its own element (Step 10 part 1, flag
 * studio_page_words, DECISIONS 2026-12-21). A car's "2019 · 85,000 km ·
 * Diesel", or "Licence no. 4512", used to be one piece of text. Studio's Live
 * preview finds the words it can type over by an element whose whole text is
 * the value (lib/inlineTextFields.ts), so a fact inside a longer line could
 * only be changed in the form. Inside Studio's Live preview, with the flag on,
 * each value is drawn in its own <span data-fact>; the line reads and looks
 * the same. Everywhere else, the published site included, the line is drawn as
 * one piece of text as before, so screen readers (VoiceOver on iPhone stops at
 * each inline element) read it as one.
 */
import React, { createContext, useContext } from 'react';

const FactSpans = createContext(false);

/** Draws facts in their own spans inside it: Studio's Live preview with the flag on. */
export function FactSpansProvider({ on, children }: { on: boolean; children: React.ReactNode }): React.ReactElement {
  return <FactSpans.Provider value={on}>{children}</FactSpans.Provider>;
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

/**
 * `text` (often a translated sentence such as "Licence no. 4512") with
 * `value` inside it drawn in its own span. When the value is not in the text
 * as typed (the sentence changed it), the text is drawn as it is.
 */
export function ValueIn({ text, value }: { text: string; value: unknown }): React.ReactElement {
  const spans = useContext(FactSpans);
  const v = str(value);
  const at = spans && v ? text.indexOf(v) : -1;
  if (at < 0) return <>{text}</>;
  return <>{text.slice(0, at)}<span data-fact="">{v}</span>{text.slice(at + v.length)}</>;
}

/** One fact of a line: plain words, or words around a value ("120 bags" around "120"). */
export type Fact = string | { text: string; value: unknown };

/** Facts joined with " · ", each in its own span (and its value in its own, inside it). */
export function FactsLine({ facts }: { facts: readonly Fact[] }): React.ReactElement {
  const spans = useContext(FactSpans);
  if (!spans) return <>{facts.map((f) => (typeof f === 'string' ? f : f.text)).join(' · ')}</>;
  return (
    <>
      {facts.map((f, i) => (
        <React.Fragment key={i}>
          {i > 0 && ' · '}
          {typeof f === 'string' ? <span data-fact="">{f}</span> : <span data-fact=""><ValueIn text={f.text} value={f.value} /></span>}
        </React.Fragment>
      ))}
    </>
  );
}
