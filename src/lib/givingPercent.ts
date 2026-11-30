// Giving as % of income. Only months that have income entered count, so a month whose
// giving is in but income isn't yet doesn't skew the year.
export interface IncomeRow { year: number; month: number; amount: number }

/** Income per 'YYYY-MM' for a year; months without any entered income are absent. */
export function incomeByMonth(rows: IncomeRow[], year: number): Record<string, number> {
  const m: Record<string, number> = {};
  for (const r of rows) {
    if (r.year !== year) continue;
    const k = `${year}-${String(r.month).padStart(2, '0')}`;
    m[k] = Math.round(((m[k] ?? 0) + Number(r.amount)) * 100) / 100;
  }
  return m;
}

export function pct(giving: number, income: number | undefined): number | null {
  return income && income > 0 ? (giving / income) * 100 : null;
}

export const fmtPct = (p: number | null) => (p == null ? '–' : `${p.toFixed(1)}%`);

/** Year % over months with income only, plus the last month with income ('YYYY-MM') or null. */
export function yearGivingPercent(givingByMonth: Record<string, number>, income: Record<string, number>) {
  const months = Object.keys(income).filter(k => income[k] > 0).sort();
  if (!months.length) return { percent: null as number | null, through: null as string | null };
  const inc = months.reduce((t, k) => t + income[k], 0);
  const giv = months.reduce((t, k) => t + (givingByMonth[k] ?? 0), 0);
  return { percent: pct(giv, inc), through: months[months.length - 1] };
}
