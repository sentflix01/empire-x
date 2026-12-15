/**
 * Chat photo links (lib/chatMedia.ts, lib/privateFiles.ts privateFileLinks):
 * one storage request per page, references never leave the server, and a
 * failure to sign hides the photo instead of failing the page. NB-077.
 */
const ENV = { ...process.env };

function loadWithSupabase() {
  process.env.SUPABASE_URL = 'https://proj.supabase.co';
  process.env.SUPABASE_STORAGE_KEY = 'test-service-key';
  process.env.SUPABASE_BUCKET = 'public-media';
  process.env.PRIVATE_SUPABASE_BUCKET = 'private-media';
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('../lib/chatMedia') as typeof import('../lib/chatMedia');
}

const REF_A = 'private:messages/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/a.png';
const REF_B = 'private:messages/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/b.png';

afterEach(() => {
  process.env = { ...ENV };
  jest.restoreAllMocks();
});

describe('signMessageMedia', () => {
  it('signs every private photo of a page in one storage request', async () => {
    const { signMessageMedia, CHAT_PHOTO_LINK_SECONDS } = loadWithSupabase();
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(JSON.stringify([
      { path: REF_A.slice(8), signedURL: '/object/sign/private-media/a.png?token=t1', error: null },
      { path: REF_B.slice(8), signedURL: '/object/sign/private-media/b.png?token=t2', error: null },
    ]), { status: 200 }));
    const rows = [
      { id: '1', type: 'text', content: 'hello' },
      { id: '2', type: 'image', content: REF_A },
      { id: '3', type: 'image', content: 'https://old.public/photo.jpg' },
      { id: '4', type: 'image', content: REF_B },
    ];
    const out = await signMessageMedia(rows, CHAT_PHOTO_LINK_SECONDS);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://proj.supabase.co/storage/v1/object/sign/private-media');
    expect(JSON.parse(String(init.body))).toEqual({ expiresIn: 3600, paths: [REF_A.slice(8), REF_B.slice(8)] });
    expect(out[0]).toBe(rows[0]);
    expect(out[1].content).toBe('https://proj.supabase.co/storage/v1/object/sign/private-media/a.png?token=t1');
    expect(out[1].media_expires_at).toEqual(expect.any(String));
    expect(out[2]).toBe(rows[2]);
    expect(out[3].content).toMatch(/token=t2$/);
    expect(JSON.stringify(out)).not.toContain('private:');
  });

  it('hides the photo, not the page, when signing fails', async () => {
    const { signMessageMedia } = loadWithSupabase();
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response('nope', { status: 500 }));
    const out = await signMessageMedia([{ type: 'image', content: REF_A }], 60);
    expect(out[0]).toMatchObject({ content: null, media_unavailable: true });
  });

  it('does not call storage when there is nothing to sign', async () => {
    const { signMessageMedia } = loadWithSupabase();
    const fetchMock = jest.spyOn(global, 'fetch');
    const rows = [{ type: 'text', content: 'private:messages/x/y/z.png' }];
    expect(await signMessageMedia(rows, 60)).toBe(rows);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('gives moderators a 60-second link', async () => {
    const { moderatorMediaContent } = loadWithSupabase();
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(JSON.stringify([
      { path: REF_A.slice(8), signedURL: '/object/sign/private-media/a.png?token=m', error: null },
    ]), { status: 200 }));
    expect(await moderatorMediaContent('image', REF_A)).toMatch(/token=m$/);
    expect(JSON.parse(String((fetchMock.mock.calls[0][1] as RequestInit).body)).expiresIn).toBe(60);
    expect(await moderatorMediaContent('text', 'hello')).toBe('hello');
  });
});

describe('isOwnChatPhotoRef', () => {
  it('accepts only the sender\'s own folder in this chat', () => {
    const { isOwnChatPhotoRef } = loadWithSupabase();
    const conv = '11111111-1111-4111-8111-111111111111';
    const me = '22222222-2222-4222-8222-222222222222';
    expect(isOwnChatPhotoRef(REF_A, conv, me)).toBe(true);
    expect(isOwnChatPhotoRef(REF_A, conv, '33333333-3333-4333-8333-333333333333')).toBe(false);
    expect(isOwnChatPhotoRef(REF_A, '44444444-4444-4444-8444-444444444444', me)).toBe(false);
    expect(isOwnChatPhotoRef(`https://x.test/${REF_A}`, conv, me)).toBe(false);
    expect(isOwnChatPhotoRef(undefined, conv, me)).toBe(false);
  });
});

describe('private storage in production without a bucket', () => {
  it('fails closed with a code and a log message that names the setting', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.SUPABASE_URL;
    delete process.env.PRIVATE_SUPABASE_BUCKET;
    delete process.env.RECEIPTS_SUPABASE_BUCKET;
    jest.resetModules();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { storePrivateFile, PRIVATE_STORAGE_UNAVAILABLE } = require('../lib/privateFiles') as typeof import('../lib/privateFiles');
    await expect(storePrivateFile('messages/a/b', Buffer.from('x'), 'image/png')).rejects.toMatchObject({
      statusCode: 503, code: PRIVATE_STORAGE_UNAVAILABLE, message: expect.stringContaining('PRIVATE_SUPABASE_BUCKET'),
    });
  });
});
