import type { Metadata } from 'next';
import MainContent from '@/components/layout/MainContent';
import CommunityGuidelinesPage from '@/views/CommunityGuidelines';

export const metadata: Metadata = {
  title: 'Community Guidelines',
  description: 'What is allowed on Nodbusiness, how we enforce the rules and how to contest a decision.',
};

/**
 * Public, like the other policies: people must be able to read the rules
 * before they sign up and while their account is suspended (audit NB-117).
 */
export default function Page() {
  return (
    <MainContent>
      <CommunityGuidelinesPage />
    </MainContent>
  );
}
