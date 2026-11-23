import { parseUuidList } from '../lib/uuidList';
import { buildWhere } from '../utils/crud';

// Feed performance: post cards look up many authors at once with
// ?user_ids= / ?owner_ids= instead of one request per post.

const A = '0f6b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d';
const B = '1b0f9a52-5c1f-4d1b-9a43-2f3c8e1d7a10';

describe('parseUuidList', () => {
  it('returns null when absent and valid unique ids otherwise', () => {
    expect(parseUuidList(undefined)).toBeNull();
    expect(parseUuidList('')).toBeNull();
    expect(parseUuidList(`${A},${B},${A}, not-a-uuid`)).toEqual([A, B]);
    expect(parseUuidList("1' OR 1=1--")).toEqual([]);
    expect(parseUuidList(['a', 'b'])).toEqual([]);
  });

  it('caps the list', () => {
    const many = Array.from({ length: 80 }, (_, i) => `0f6b1c2d-3e4f-4a5b-8c6d-${String(i).padStart(12, '0')}`).join(',');
    expect(parseUuidList(many)).toHaveLength(50);
  });
});

describe('buildWhere', () => {
  it('matches any item of an array value with one parameter', () => {
    expect(buildWhere({ owner_id: [A, B], status: 'published' })).toEqual({
      clause: 'WHERE owner_id = ANY($1) AND status = $2',
      values: [[A, B], 'published'],
    });
  });
});
