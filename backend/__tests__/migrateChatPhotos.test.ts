/**
 * scripts/migrate-chat-photos.ts only touches this app's own public storage:
 * any other host is skipped, so the one-off script never fetches arbitrary URLs.
 */
const ENV = { ...process.env };

afterEach(() => { process.env = { ...ENV }; jest.resetModules(); });

function load() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('../scripts/migrate-chat-photos') as typeof import('../scripts/migrate-chat-photos');
}

describe('ownPublicSource', () => {
  it('accepts local uploads, the public Supabase bucket and R2, and nothing else', () => {
    process.env.API_URL = 'https://api.example.test';
    process.env.SUPABASE_URL = 'https://proj.supabase.co';
    process.env.SUPABASE_BUCKET = 'media';
    process.env.R2_PUBLIC_URL = 'https://cdn.example.test';
    const { ownPublicSource } = load();
    expect(ownPublicSource('https://api.example.test/uploads/a.jpg')).toMatchObject({ kind: 'local' });
    expect(ownPublicSource('https://proj.supabase.co/storage/v1/object/public/media/x/a.jpg?v=1'))
      .toEqual({ kind: 'remote', url: 'https://proj.supabase.co/storage/v1/object/public/media/x/a.jpg' });
    expect(ownPublicSource('https://cdn.example.test/a.jpg')).toEqual({ kind: 'remote', url: 'https://cdn.example.test/a.jpg' });
    expect(ownPublicSource('https://proj.supabase.co/storage/v1/object/public/other/a.jpg')).toBeNull();
    expect(ownPublicSource('https://evil.example.test/a.jpg')).toBeNull();
    expect(ownPublicSource('http://169.254.169.254/latest/meta-data')).toBeNull();
    expect(ownPublicSource('https://api.example.test/uploads/..%2F..%2Fetc/passwd')).toBeNull();
    expect(ownPublicSource('private:messages/a/b/c.png')).toBeNull();
  });
});
