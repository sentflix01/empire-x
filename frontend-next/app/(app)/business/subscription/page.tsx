'use client';
import OwnerPage from '@/components/business/OwnerPage';
import DeletedBusinessReceipts from '@/components/business/DeletedBusinessReceipts';
import BusinessSubscription from '@/views/BusinessSubscription';

export default function Page() {
  return <OwnerPage after={<div className="mx-auto max-w-xl"><DeletedBusinessReceipts /></div>}><BusinessSubscription /></OwnerPage>;
}
