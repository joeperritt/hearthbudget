/**
 * Funding math for a month's budget plan. A plan month is funded by the previous
 * month's net income; on the 1st, savings tops up checking so it can pay the credit
 * card and the whole budget. Net amounts live in budget_month_funding, never in the
 * 2717 income tracker (which holds gross and is only read here).
 */
export interface IncomeSource { id: string; year: number; name: string; sort_order: number; bank_match?: string | null; bank_account?: string | null }
export interface IncomeEntry { id: string; source_id: string; month: number; amount?: number | null }
export interface IncomeDeposit { entry_id: string; amount: number; source?: string | null; skipped?: boolean | null }
export interface BankTx { date: string; description: string; amount: number; account: string }
export interface OneOff { id: string; name: string; amount: number | null }
export interface Funding {
  net_income: Record<string, number>; one_offs: OneOff[]; checking_balance: number | null; credit_card_due: number | null;
  /** Transaction ids left out of the bank check (one-offs). */
  excluded_deposits: string[];
  /** Source names whose amount was filled in by "Use bank amounts". */
  bank_sources: string[];
}
export const EMPTY_FUNDING: Funding = { net_income: {}, one_offs: [], checking_balance: null, credit_card_due: null, excluded_deposits: [], bank_sources: [] };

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

const payDate = (t: { date: string; description: string }) => {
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
  const move = cents((funding.credit_card_due ?? 0) + budgetTotal - (funding.checking_balance ?? 0));
  const balancesReady = funding.checking_balance !== null && funding.credit_card_due !== null;
  const actualTransfer = Math.max(0, move);
  const leftInSavings = balancesReady ? cents(totalNet - actualTransfer) : null;
  return { totalNet, leftInSavings, move, transferNeeded: move > 0 };
}

export const leftInSavingsLine = (leftInSavings: number) => leftInSavings >= 0
  ? `${fmtMoney(leftInSavings)} stays in savings after the transfer`
  : `Transfer is ${fmtMoney(-leftInSavings)} more than last month's income`;

/* ---------- "Check against bank": what actually landed in checking for the income month ---------- */
export interface CheckTx { id: string; date: string; description: string; amount: number; account: string }
interface CheckRule { match?: string; under?: number; atLeast?: number; tracker?: boolean }
export const CHECK_ACCOUNT = 'checking';
const BLACKBRIDGE = 'BLACKBRIDGE FINA PAYROLL';
/** Both Blackbridge paychecks share one bank description; Katie's are the ones under $2,000. */
export const W2_SPLIT = 2000;
export const CHECK_RULES: Record<string, CheckRule> = {
  'katie barre3': { match: 'BARRE COLUMBIA L PAYROLL' },
  'katie blackbridge w2': { match: BLACKBRIDGE, under: W2_SPLIT },
  'joe blackbridge w2': { match: BLACKBRIDGE, atLeast: W2_SPLIT },
  // Distributions don't come through checking: the income tracker's amount is used instead.
  'joe blackbridge distributions': { tracker: true },
};
export const CHECK_MATCHES = [...new Set(Object.values(CHECK_RULES).map(r => r.match).filter(Boolean))] as string[];
export const checkKind = (name: string): 'bank' | 'tracker' | null => {
  const r = CHECK_RULES[name.trim().toLowerCase()];
  return r ? (r.tracker ? 'tracker' : 'bank') : null;
};

export interface CheckDeposit { id: string; date: string; amount: number; included: boolean }
export interface CheckRow { name: string; kind: 'bank' | 'tracker'; typed: number | null; deposits: CheckDeposit[]; total: number | null; diff: number | null }

/** One row per source that has a rule: typed vs bank (or tracker), with each deposit and whether it counts. A null total means nothing to use. */
export function bankCheck(rows: NetRow[], txs: CheckTx[], excluded: string[], incomeMonth: string, tracker: (name: string) => number | null): CheckRow[] {
  const out: CheckRow[] = [];
  for (const r of rows) {
    const rule = CHECK_RULES[r.name.trim().toLowerCase()];
    if (!rule) continue;
    const typed = r.typed ?? r.auto;
    let total: number | null; let deposits: CheckDeposit[] = [];
    if (rule.tracker) {
      const t = tracker(r.name);
      total = t !== null && t > 0 ? cents(t) : null;
    } else {
      const match = rule.match!.toLowerCase();
      deposits = txs
        .filter(t => t.account === CHECK_ACCOUNT && Number(t.amount) < 0 && t.description.toLowerCase().startsWith(match) && payDate(t).startsWith(incomeMonth))
        .map(t => ({ id: t.id, date: payDate(t), amount: cents(Math.abs(Number(t.amount))), included: !excluded.includes(t.id) }))
        .filter(d => (rule.under === undefined || d.amount < rule.under) && (rule.atLeast === undefined || d.amount >= rule.atLeast))
        .sort((a, b) => a.date.localeCompare(b.date) || a.amount - b.amount);
      total = deposits.length ? cents(deposits.filter(d => d.included).reduce((t, d) => t + d.amount, 0)) : null;
    }
    out.push({ name: r.name, kind: rule.tracker ? 'tracker' : 'bank', typed, deposits, total, diff: total !== null && typed !== null ? cents(total - typed) : null });
  }
  return out;
}

/** "Use bank amounts": the checked totals replace the typed figures; sources with nothing to use keep what was typed. */
export function applyBankCheck(funding: Funding, check: CheckRow[], rows: NetRow[]): Pick<Funding, 'net_income' | 'bank_sources'> {
  const net = { ...funding.net_income };
  const marks = new Set(funding.bank_sources);
  for (const c of check) {
    if (c.total === null) continue;
    const r = rows.find(x => x.name === c.name);
    // A source that already fills in from the bank with the same amount just goes back to doing that.
    if (r?.bank && r.auto === c.total) delete net[c.name]; else net[c.name] = c.total;
    marks.add(c.name);
  }
  return { net_income: net, bank_sources: [...marks] };
}
