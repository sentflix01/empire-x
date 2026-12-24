/** A file or link typed or uploaded for a website section, only when it is safe to open. */
export function safeHref(raw: unknown): string | null {
  const v = String(raw ?? '').trim();
  if (/^https?:\/\/[^\s]+$/i.test(v)) return v;
  return /^\/(?!\/)[^\s\\]*$/.test(v) ? v : null;
}

export function siteFile(raw: unknown): { url: string; kind: string } | null {
  const url = safeHref(raw);
  if (!url) return null;
  const ext = url.split(/[?#]/)[0].match(/\.([a-z0-9]{2,5})$/i)?.[1].toUpperCase() ?? '';
  return { url, kind: ext === 'JPEG' || ext === 'JFIF' ? 'JPG' : ['PDF', 'JPG', 'PNG', 'WEBP', 'GIF', 'AVIF', 'HEIC', 'HEIF'].includes(ext) ? ext : '' };
}
