import type { Metadata } from 'next';
import MainContent from '@/components/layout/MainContent';
import AppealPage from '@/views/AppealPage';

// Signed-out appeal page (NB-012): works while an account is suspended. Never
// indexed or previewed; it is reached from the suspension notice and sign-in.
export const metadata: Metadata = {
  title: 'Appeal a moderation decision',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function Page() {
  return (
    <MainContent>
      <AppealPage />
    </MainContent>
  );
}
