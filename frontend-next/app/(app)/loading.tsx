/**
 * loading.tsx — grey shapes for every signed-in page while it is on its way.
 * Feed, marketplace, orders, messages, websites and notifications have their
 * own, in the layout of that page (audit NB-341).
 */
import PageSkeleton from '@/components/ui/PageSkeleton';

export default function AppLoading() {
  return <PageSkeleton kind="feed" />;
}
