/**
 * docs/backend/SOCKET_EVENTS.md lists every live event (audit NB-183): the ones
 * the server listens to and sends, and the ones the web app sends and handles.
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..');
const doc = fs.readFileSync(path.join(ROOT, '..', 'docs', 'backend', 'SOCKET_EVENTS.md'), 'utf8');

function sources(dir: string, exts: RegExp): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : sources(p, exts);
    return exts.test(e.name) && !/\.test\./.test(e.name) ? [fs.readFileSync(p, 'utf8')] : [];
  });
}
/** Event names in the first column of a section's table. */
function documented(heading: string): string[] {
  const section = doc.split(/^## /m).find((s) => s.startsWith(heading));
  if (!section) throw new Error(`No section "${heading}"`);
  return [...section.matchAll(/^\| `(\w+)` \|/gm)].map((m) => m[1]).sort();
}
const names = (text: string, re: RegExp) => [...text.matchAll(re)].map((m) => m[1]);
const unique = (list: string[]) => [...new Set(list)].sort();

const socketTs = fs.readFileSync(path.join(ROOT, 'socket.ts'), 'utf8');
const backend = [socketTs, ...['routes', 'lib', 'utils', 'scripts'].flatMap((d) => sources(path.join(ROOT, d), /\.[jt]s$/))].join('\n');

describe('SOCKET_EVENTS.md', () => {
  it('lists every event the server listens to', () => {
    const heard = unique(names(socketTs, /socket\.on\('(\w+)'/g)).filter((n) => !['connection', 'disconnect', 'error'].includes(n));
    expect(heard.length).toBeGreaterThanOrEqual(5);
    expect(documented('Client → server')).toEqual(heard);
  });

  it('lists every event the server sends', () => {
    const sent = unique([...names(backend, /\)\.emit\('(\w+)'/g), ...names(backend, /emitToUser\([^;]*?, '(\w+)'/g)]);
    expect(sent.length).toBeGreaterThanOrEqual(18);
    expect(documented('Server → client')).toEqual(sent);
  });

  it('covers every event the web app sends and handles', () => {
    const web = ['lib', 'components', 'views'].flatMap((d) => sources(path.join(ROOT, '..', 'frontend-next', d), /\.tsx?$/))
      .filter((s) => /getSocket|getIO/.test(s)).join('\n');
    const used = unique([
      ...names(web, /\.(?:on|emit)\(\s*['"](\w+)['"]/g),
      ...names(web, /\['([a-z]+_[a-z_]+)', (?:on\w+|refresh)\]/g),
    ]).filter((n) => !['connect', 'disconnect', 'connect_error', 'select'].includes(n));
    expect(used.length).toBeGreaterThanOrEqual(15);
    const all = new Set([...documented('Client → server'), ...documented('Server → client')]);
    expect(used.filter((n) => !all.has(n))).toEqual([]);
  });
});
