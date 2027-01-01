import type { TFunction } from 'i18next';

/** An order's status as one short word for a chat card, in the person's language; an unknown status is shown tidied up. */
export function orderStatusText(t: TFunction, status: string): string {
  const plain = `${status.charAt(0).toUpperCase()}${status.slice(1).replace(/_/g, ' ')}`;
  // The Orders page's "requested" text is a sentence; the card needs one word.
  return status === 'requested' ? t('messages.requested') : t(`orders.status.${status}`, { defaultValue: plain });
}
