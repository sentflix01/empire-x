/**
 * Mirrors backend/lib/showroomInput.ts `slugBase` so the builder preview shows
 * the address the server will actually assign. Non-Latin titles (for example
 * Amharic) become "site" or "site-<latin part>"; the server adds a short
 * suffix only when the address is already taken.
 */
export function showroomSlugPreview(title: string): string {
  const base = title.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "");
  if (!title.trim()) return "your-site";
  return base.length >= 3 ? base : `site${base ? `-${base}` : ""}`;
}
