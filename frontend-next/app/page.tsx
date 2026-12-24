import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';

/**
 * Root route — redirect based on auth state (also the installed app's start URL).
 * Signed in (the nb_auth hint cookie that proxy.ts and AuthContext use) → /feed
 * Guests → /landing
 *
 * Audit NB-321: this read an `access_token` cookie, which the app never sets
 * (the JWT stays in memory, TD-014), so everyone was sent to the landing page.
 */
export default async function RootPage() {
  const cookieStore = await cookies();
  const signedIn = cookieStore.get('nb_auth')?.value === '1';
  redirect(signedIn ? '/feed' : '/landing');
}
