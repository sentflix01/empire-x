/**
 * Server-rendered schema.org structured data. JSON-LD is a data block, not
 * script the browser runs. "<" is escaped so text from listings cannot close
 * the tag (no HTML injection through a product title or description).
 */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export default function JsonLd({ data }: { data: Record<string, unknown> | null }) {
  if (!data) return null;
  // Escaped JSON data block (see serializeJsonLd), never executable script.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
