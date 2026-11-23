/**
 * Header icon links with a count badge carry the badge's text in their name
 * (WCAG 2.5.3 Label in Name): "Notifications, 3 unread", "Cart, 9+ items".
 * Found by the signed-in axe check in CI (e2e/signed-in-a11y.spec.ts).
 */
import { describe, it, expect } from 'vitest';
import { badgeText, countLabel } from '@/components/layout/AppLayout';

describe('header badge labels', () => {
  it('shows the count, or 9+ above nine', () => {
    expect(badgeText(3)).toBe('3');
    expect(badgeText(9)).toBe('9');
    expect(badgeText(12)).toBe('9+');
  });

  it('puts exactly what the badge shows into the link name', () => {
    expect(countLabel('Notifications', 3, 'unread')).toBe('Notifications, 3 unread');
    expect(countLabel('Messages', 12, 'unread')).toBe('Messages, 9+ unread');
    expect(countLabel('Cart', 4, 'items')).toBe('Cart, 4 items');
  });

  it('is just the label when there is no badge', () => {
    expect(countLabel('Notifications', 0, 'unread')).toBe('Notifications');
  });
});
