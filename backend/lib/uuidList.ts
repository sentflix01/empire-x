const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Parses a comma-separated list of UUIDs from a query string (for batched
 * lookups such as ?user_ids=a,b,c). Returns null when the value is absent;
 * an empty array when it is present but has no valid ids. Duplicates removed,
 * at most `max` ids.
 */
export function parseUuidList(value: unknown, max = 50): string[] | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') return [];
  const ids = [...new Set(value.split(',').map((v) => v.trim()).filter((v) => UUID_RE.test(v)))];
  return ids.slice(0, max);
}
