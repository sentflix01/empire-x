'use client';
/**
 * The signed-in visitor's name and email, to fill a contact form for them
 * (300-type run, 14 Dec: ten visitor forms asked a signed-in visitor to type
 * them again). Empty for a guest; the visitor can still change them.
 */
import type { Dispatch, SetStateAction } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { useAccountPrefill } from '@/lib/useAccountPrefill';

export function useSignedInContact(): { name: string; email: string } {
  const { user } = useAuth();
  return { name: user?.full_name?.trim() ?? '', email: user?.email?.trim() ?? '' };
}

/**
 * Also fills name and email when the account arrives after the form opened
 * (the page was still loading); never overwrites what the visitor typed.
 * Uses main's useAccountPrefill, as Buy now and room booking do.
 */
export function usePrefillSignedIn<T extends { name: string; email: string }>(setContact: Dispatch<SetStateAction<T>>): void {
  const { user } = useAuth();
  useAccountPrefill(user ? { full_name: user.full_name?.trim(), email: user.email?.trim() } : null, setContact);
}
