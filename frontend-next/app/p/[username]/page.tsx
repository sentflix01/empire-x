import { redirect } from 'next/navigation';

/**
 * /p/<id> — short profile link. Audit NB-322: this rendered the profile view,
 * which reads params.id; the route gives params.username, so every visitor saw
 * their own profile. Accounts have no username, so the segment is the user id
 * and the link goes to /profile/<id> (same privacy rules as that page). A
 * temporary redirect (307), so a username route can take this path later.
 */
export default async function Page({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  redirect(`/profile/${encodeURIComponent(username)}`);
}
