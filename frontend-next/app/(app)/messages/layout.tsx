import type { Metadata } from 'next';
import MessagesShell from '@/components/messaging/MessagesShell';

// A page title of its own (WCAG 2.4.2, audit NB-297); the page is a client
// component, so the metadata lives here. The root template adds " | Nodbusiness".
export const metadata: Metadata = {
  title: 'Messages',
  // Signed-in or utility page: keep it out of search results.
  robots: { index: false, follow: false },
};

/** Keeps the chat list beside the open chat on tablets and computers. */
export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  return <MessagesShell>{children}</MessagesShell>;
}
