'use client';
import OwnerPage from '@/components/business/OwnerPage';
import CouponsManage from '@/views/CouponsManage';

export default function Page() {
  return <OwnerPage leftovers="/api/coupons/mine"><CouponsManage /></OwnerPage>;
}
