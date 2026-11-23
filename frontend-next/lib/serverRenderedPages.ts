/**
 * Public pages whose content is rendered on the server. AppLayout shows them at
 * once instead of behind the sign-in check spinner, so the first HTML (what
 * search engines, link previews and slow connections see first) contains the
 * page and its structured data. Each of these pages works for guests and
 * updates when the signed-in user is known.
 */
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const SERVER_RENDERED_PUBLIC_PAGE = new RegExp(`^/(?:marketplace|products/${UUID}|profile/${UUID})$`, 'i');

export function isServerRenderedPublicPage(pathname: string | null | undefined): boolean {
  return !!pathname && SERVER_RENDERED_PUBLIC_PAGE.test(pathname);
}
