/**
 * The sum behind the "Payment plan" website section: a deposit now and the
 * rest in equal months. An extra charge, if the owner sets one, is added once
 * to the amount left after the deposit; it is not a yearly interest rate.
 */
export interface PlanRules { price: number; minDeposit: number; maxMonths: number; extra: number; currency: string }
export interface PlanResult { deposit: number; monthly: number; extra: number; total: number }

const num = (v: unknown) => { const n = parseFloat(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) ? n : NaN; };
const clamp = (n: number, min: number, max: number, fallback: number) => (Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback);
export const MAX_PRICE = 1e12;

/** The owner's typed settings, kept inside sensible limits; price 0 when none was typed. */
export function planRules(s: Record<string, unknown>): PlanRules {
  return {
    price: clamp(num(s.ppPrice), 0, MAX_PRICE, 0),
    minDeposit: clamp(num(s.ppDeposit), 0, 90, 0),
    maxMonths: Math.round(clamp(num(s.ppMonths), 1, 360, 12)),
    extra: clamp(num(s.ppExtra), 0, 100, 0),
    currency: String(s.ppPrice ?? '').match(/[A-Z]{3}|[$€£]|ብር/i)?.[0].toUpperCase() ?? 'ETB',
  };
}

const cents = (n: number) => Math.round(n * 100) / 100;

export function paymentPlan(price: number, depositPercent: number, months: number, extraPercent: number): PlanResult {
  const deposit = cents(price * depositPercent / 100);
  const left = price - deposit;
  const extra = cents(left * extraPercent / 100);
  return { deposit, extra, monthly: cents((left + extra) / months), total: cents(price + extra) };
}
