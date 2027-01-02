/**
 * Funding math for a month's budget plan. A plan month is funded by the previous
 * month's net income; on the 1st, savings tops up checking so it can pay the credit
 * card and the whole budget. Net amounts live in budget_month_funding, never in the
 * 2717 income tracker (which holds gross and is only read here).
 */
export interface IncomeSource { id: string; year: number; name: string; sort_order: number; bank_match?: string | null; bank_account?: string | null }
export interface IncomeEntry { id: string; source_id: string; month: number }
export interface IncomeDeposit { entry_id: string; amount: number; source?: string | null; skipped?: boolean | null }
export interface BankTx { date: string; description: string; amount: number; account: string }
export interface OneOff { id: string; name: string; amount: number | null }
export interface Funding { net_income: Record<string, number>; one_offs: OneOff[]; checking_balance: number | null; credit_card_due: number | null }
export const EMPTY_FUNDING: Funding = { net_income: {}, one_offs: [], checking_balance: null, credit_card_due: null };

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const fmtMoney = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

/** '2027-02' -> '2027-01'; January goes back to December of the year before. */
export function incomeMonthOf(planMonth: string): string {
  const [y, m] = planMonth.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}
export const monthName = (key: string) => MONTHS[Number(key.split('-')[1]) - 1] ?? '';

/** "1,234.50" -> 1234.5; blank or not a number -> null. */
export function parseMoney(text: string): number | null {
  const t = text.replace(/[^0-9.-]/g, '');
  if (!t || t === '-' || t === '.') return null;
  const n = Number(t);
  return Number.isFinite(n) ? cents(n) : null;
}

/** The tracker's sources for that year; when the year has none yet, the names from the nearest earlier year (else the nearest later). */
export function planSources(sources: IncomeSource[], year: number): IncomeSource[] {
  const years = [...new Set(sources.map(s => s.year))];
  const pick = years.includes(year) ? year
    : years.filter(y => y < year).sort((a, b) => b - a)[0] ?? years.sort((a, b) => a - b)[0];
  return sources.filter(s => s.year === pick).sort((a, b) => a.sort_order - b.sort_order);
}

const payDate = (t: BankTx) => {
  const m = /PAYROLL (\d{2})(\d{2})(\d{2})/.exec(t.description);
  return m ? `20${m[1]}-${m[2]}-${m[3]}` : t.date;
};

/**
 * Bank paychecks for a source in one income month: the tracker's matched deposits
 * (not removed ones). When the tracker has no source for that year yet, the same
 * bank rule is applied to the bank transactions directly, without writing anything.
 */
export function bankAmount(source: IncomeSource, incomeMonth: string, sources: IncomeSource[], entries: IncomeEntry[], deposits: IncomeDeposit[], txs: BankTx[]): number | null {
  if (!source.bank_match) return null;
  const [y, m] = incomeMonth.split('-').map(Number);
  const own = sources.find(s => s.year === y && s.name.toLowerCase() === source.name.toLowerCase());
  if (own) {
    const entry = entries.find(e => e.source_id === own.id && e.month === m);
    const paid = entry ? deposits.filter(d => d.entry_id === entry.id && d.source === 'bank' && !d.skipped) : [];
    return paid.length ? cents(paid.reduce((t, d) => t + Number(d.amount), 0)) : null;
  }
  const rule = source.bank_match.toLowerCase();
  const paid = txs.filter(t => t.account === source.bank_account && Number(t.amount) < 0 && t.description.toLowerCase().startsWith(rule) && payDate(t).startsWith(incomeMonth));
  return paid.length ? cents(paid.reduce((t, x) => t + Math.abs(Number(x.amount)), 0)) : null;
}

export interface NetRow { name: string; bank: boolean; auto: number | null; typed: number | null; amount: number }
export function netRows(list: IncomeSource[], funding: Funding, auto: (s: IncomeSource) => number | null): NetRow[] {
  return list.map(s => {
    const a = auto(s);
    const typed = typeof funding.net_income[s.name] === 'number' ? funding.net_income[s.name] : null;
    return { name: s.name, bank: !!s.bank_match, auto: a, typed, amount: typed ?? a ?? 0 };
  });
}

export function fundingTotals(rows: NetRow[], funding: Funding, budgetTotal: number) {
  const totalNet = cents(rows.reduce((t, r) => t + r.amount, 0) + funding.one_offs.reduce((t, o) => t + (o.amount ?? 0), 0));
  const netAfter = cents(totalNet - budgetTotal);
  const move = cents((funding.credit_card_due ?? 0) + budgetTotal - (funding.checking_balance ?? 0));
  return { totalNet, netAfter, move, transferNeeded: move > 0 };
}

export const netAfterLine = (netAfter: number) => netAfter >= 0
  ? `${fmtMoney(netAfter)} extra stays in savings`
  : `Budget is ${fmtMoney(-netAfter)} more than last month's income`;
