/**
 * Business Analytics CSV: products have Saves (bookmarks), not likes, and
 * revenue is a number even when order totals arrive as decimal strings.
 */
import { describe, expect, it } from 'vitest';
import { buildAnalyticsReport, revenueText } from '@/lib/exportReport';

describe('buildAnalyticsReport', () => {
  const report = buildAnalyticsReport({
    bizName: 'Test Shop',
    revenue: [{ currency: 'ETB', amount: 350 }, { currency: 'USD', amount: 40 }],
    stats: { totalOrders: 2, totalViews: 40, totalSaves: 3, totalEngagement: 45 },
    salesData: [{ day: 'Mon', revenue: [{ currency: 'ETB', amount: 350 }], orders: 2 }],
    engagementData: [{ day: 'Mon', engagement: 5, saves: 3, orders: 2 }],
    products: [{ id: 'p1', title: 'Coffee', view_count: 40, price: '100.00', stock: 4, status: 'active', saves: 2, orders: 1 }],
    orders: [{ product_title: 'Coffee', total_price: '100.00', currency: 'ETB', status: 'paid' }],
    conversionRate: 5,
  });
  const value = (metric: string) => report.find((r) => r.Metric === metric)?.Value;

  it('reports saves, not likes', () => {
    expect(value('Product Saves')).toBe(3);
    expect(value('Mon - Saves')).toBe(3);
    expect(report.some((r) => String(r.Metric).includes('Like') || String(r.Value).includes('Likes'))).toBe(false);
  });

  it('shows the saves and orders of a product', () => {
    expect(String(value('Coffee'))).toContain('Saves: 2 | Orders: 1');
  });

  it('keeps revenue as numbers, one row per currency', () => {
    expect(value('Total Revenue ETB (paid orders)')).toBe(350);
    expect(value('Total Revenue USD (paid orders)')).toBe(40);
    expect(value('Mon - Revenue ETB')).toBe(350);
    expect(value('Mon - Revenue USD')).toBe(0);
  });

  it('never adds two currencies together on the page', () => {
    expect(revenueText([{ currency: 'ETB', amount: 1350.5 }, { currency: 'USD', amount: 40 }])).toBe('1,350.5 ETB + 40 USD');
    expect(revenueText([])).toBe('0 ETB');
  });
});
