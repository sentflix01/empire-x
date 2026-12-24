/** The breaking-change check used by CI (audit NB-087, scripts/api-diff.js). */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { compare } = require('../scripts/api-diff.js');

type Json = Record<string, unknown>;
const spec = (op: Json, extra: Json = {}) => ({ paths: { '/api/x/{id}': { get: op }, ...extra }, components: { schemas: {} } });
const answer = (properties: Json, required = Object.keys(properties)) => ({ 'x-auth': 'public', responses: { 200: { content: { 'application/json': { schema: { type: 'object', properties, required } } } } } });
const request = (properties: Json, required: string[]) => ({ responses: {}, requestBody: { content: { 'application/json': { schema: { type: 'object', properties, required } } } } });
const text = { type: 'string' };

describe('api-diff', () => {
  it('allows additions', () => {
    const r = compare(spec(answer({ a: text })), spec(answer({ a: text, b: text }), { '/api/y': { post: { responses: {} } } }));
    expect(r.added).toEqual(['POST /api/y']);
    expect(r.breaking).toEqual([]);
  });

  it.each([
    ['a removed answer field', answer({ a: text, b: text }), answer({ a: text }), 'answer 200.b: removed'],
    ['a retyped answer field', answer({ a: text }), answer({ a: { type: 'integer' } }), 'answer 200.a: can now be integer (was string)'],
    ['a field that can now be null', answer({ a: text }), answer({ a: { type: ['string', 'null'] } }), 'answer 200.a: can now be null (was string)'],
    ['a field that can now be missing', answer({ a: text }), answer({ a: text }, []), 'answer 200.a: no longer always present'],
    ['a newly required request field', request({ a: text }, []), request({ a: text }, ['a']), 'request.a: newly required'],
    ['a request field that is gone', request({ a: text, b: text }, []), request({ a: text }, []), 'request.b: no longer accepted'],
    ['new sign-in', { 'x-auth': 'public', responses: {} }, { 'x-auth': 'auth', responses: {} }, 'now needs sign-in'],
  ])('reports %s', (_name, before, after, line) => {
    expect(compare(spec(before as Json), spec(after as Json)).breaking).toEqual([`GET /api/x/{id}: ${line}`]);
  });

  it('reports a removed route unless it was retired first', () => {
    const empty = { paths: {}, components: { schemas: {} } };
    expect(compare(spec({ responses: {} }), empty).breaking).toHaveLength(1);
    expect(compare(spec({ responses: {}, deprecated: true }), empty).breaking).toEqual([]);
  });

  it('ignores renamed path parameters', () => {
    const renamed = { paths: { '/api/x/{key}': { get: { responses: {} } } }, components: { schemas: {} } };
    expect(compare(spec({ responses: {} }), renamed)).toMatchObject({ added: [], removed: [], breaking: [] });
  });
});
