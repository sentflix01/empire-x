import PageSkeleton from '@/components/ui/PageSkeleton';

/** Shown while the page is on its way (audit NB-341). */
export default function Loading() {
  return <PageSkeleton kind="chats" />;
}
