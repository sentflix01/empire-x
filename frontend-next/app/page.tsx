import { redirect } from 'next/navigation';

/**
 * Root route: everyone opens the feed (owner, 25 Dec 2026: "when user open the app … let user
 * get explore as a guest"). Signed-in users see their feed; guests see the public business
 * feed with the "Browsing as a guest" banner. The landing page stays at /landing, linked from
 * the guest header ("Landing"). Until 25 Dec 2026 guests were sent to /landing.
 */
export default function RootPage() {
  redirect('/feed');
}
