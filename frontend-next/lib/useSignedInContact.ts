'use client';
/**
 * The signed-in visitor's name and email, to fill a contact form for them
 * (300-type run, 14 Dec: ten visitor forms asked a signed-in visitor to type
 * them again). Empty for a guest; the visitor can still change them.
 */
import { useAuth } from '@/lib/AuthContext';

export function useSignedInContact(): { name: string; email: string } {
  const { user } = useAuth();
  return { name: user?.full_name?.trim() ?? '', email: user?.email?.trim() ?? '' };
}
