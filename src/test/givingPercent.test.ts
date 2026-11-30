import { describe, it, expect } from 'vitest';
import { incomeByMonth, yearGivingPercent, pct, fmtPct } from '@/lib/givingPercent';
import { givingTotals, type GivingEntry } from '@/lib/giving';

const g = (gift_date: string, amount: number, extra: Partial<GivingEntry> = {}) =>
  ({ id: gift_date + amount, gift_date, amount, type: 'Church', recipient: 'X', notes: null, ...extra }) as GivingEntry;

describe('giving as % of income', () => {
  it('only counts months that have income entered', () => {
    const income = incomeByMonth([{ year: 2026, month: 10, amount: 40000 }, { year: 2026, month: 11, amount: 40000 }], 2026);
    const giving = { '2026-10': 4000, '2026-11': 4000, '2026-12': 9000 };
    const r = yearGivingPercent(giving, income);
    expect(r.percent).toBeCloseTo(10);
    expect(r.through).toBe('2026-11');
  });
  it('shows – for a month without income', () => {
    expect(fmtPct(pct(4000, undefined))).toBe('–');
    expect(fmtPct(pct(4000, 40816.33))).toBe('9.8%');
  });
  it('shows – for a year with no income', () => {
    const r = yearGivingPercent({ '2025-05': 1000 }, incomeByMonth([{ year: 2026, month: 1, amount: 5 }], 2025));
    expect(fmtPct(r.percent)).toBe('–');
    expect(r.through).toBeNull();
  });
  it('counts unassigned buckets and skips skipped entries', () => {
    const t = givingTotals([g('2026-11-01', 1000), g('2026-11-02', 500, { unassigned: true }), g('2026-11-03', 700, { skipped: true })], 2026);
    expect(yearGivingPercent(t.byMonth, { '2026-11': 15000 }).percent).toBeCloseTo(10);
  });
});
