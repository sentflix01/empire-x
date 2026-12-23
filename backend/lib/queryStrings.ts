/**
 * lib/queryStrings.ts — query parameters as text only.
 *
 * Express turns `?q=a&q=b` into an array and (with the extended parser)
 * `?q[x]=1` into an object, so a cast to Record<string, string> is not true at
 * run time: length limits and string checks can be skipped (CodeQL
 * js/type-confusion-through-parameter-tampering). Only plain text values are
 * kept here; anything else counts as not sent.
 */
export function queryStrings(query: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (typeof value === 'string') out[key] = value;
  }
  return out;
}
