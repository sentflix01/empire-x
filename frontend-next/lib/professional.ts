/**
 * lib/professional.ts — shared wording and lists for Professional Services
 * (audit note/2026-12-05-professional-services-audit, owner decisions
 * 5 Dec 2026). Builder A. The server holds the same lists
 * (backend/routes/directOrders.ts BUDGET_RANGES, businessAppointments.ts
 * MEETING_MODES) and rejects anything else.
 */
import { CONFIDENTIAL_TYPES } from '@/lib/contentRules';

/** Budget ranges a quote request may name (F-002). */
export const BUDGET_RANGES = ['Under 10,000 ETB', '10,000 – 50,000 ETB', '50,000 – 200,000 ETB', 'Over 200,000 ETB', 'Not sure yet'] as const;

/** How a consultation can take place (F-003), in the server's order. */
export const MEETING_MODES = ['in_person', 'phone', 'video'] as const;
export type MeetingMode = typeof MEETING_MODES[number];
export const MEETING_MODE_LABEL: Record<MeetingMode, string> = { in_person: 'In person', phone: 'Phone call', video: 'Video call' };

/** Legal and financial types show the confidentiality note on enquiries (F-003, owner decision 3). */
export function isConfidentialType(type: unknown): boolean {
  return typeof type === 'string' && CONFIDENTIAL_TYPES.has(type);
}

export const CONFIDENTIAL_NOTE = "Please don't send confidential details yet, such as case facts, account numbers or ID numbers. Share them once the business has agreed to take you on.";
