import { supabase } from '@/integrations/supabase/client';
import { BankTx, CHECK_ACCOUNT, CHECK_MATCHES, CheckTx, EMPTY_FUNDING, Funding, IncomeDeposit, IncomeEntry, IncomeSource, bankAmount, fundingTotals, incomeMonthOf, netRows, planSources } from '@/lib/monthFunding';

const db = (table: string) => (supabase as any).from(table);
const num = (v: unknown) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const strings = (v: unknown) => (Array.isArray(v) ? v.filter(x => typeof x === 'string') : []);
const day = (d: Date) => d.toISOString().slice(0, 10);
/** A little either side of the month, since a paycheck can post a few days off its pay date. */
const window = (incomeMonth: string) => {
  const [y, m] = incomeMonth.split('-').map(Number);
  return [day(new Date(Date.UTC(y, m - 1, -9))), day(new Date(Date.UTC(y, m, 10)))];
};

export interface MonthFundingData { funding: Funding; sources: IncomeSource[]; entries: IncomeEntry[]; deposits: IncomeDeposit[]; txs: BankTx[] }

/** Everything the plan month's funding section shows. Reads only; the income tracker is never written here. */
export async function fetchMonthFunding(planMonth: string, householdId: string): Promise<MonthFundingData> {
  const incomeMonth = incomeMonthOf(planMonth);
  const [y, m] = incomeMonth.split('-').map(Number);
  const [row, src] = await Promise.all([
    db('budget_month_funding').select('net_income, one_offs, checking_balance, credit_card_due, excluded_deposits, bank_sources').eq('household_id', householdId).eq('month', planMonth).maybeSingle(),
    db('income_sources').select('id, year, name, sort_order, bank_match, bank_account').order('sort_order'),
  ]);
  const sources: IncomeSource[] = src.data ?? [];
  const own = sources.filter(s => s.year === y);
  let entries: IncomeEntry[] = [], deposits: IncomeDeposit[] = [], txs: BankTx[] = [];
  if (own.length) {
    entries = (await db('income_entries').select('id, source_id, month, amount').in('source_id', own.map(s => s.id)).eq('month', m)).data ?? [];
    if (entries.length) deposits = (await db('income_deposits').select('entry_id, amount, source, skipped').in('entry_id', entries.map(x => x.id))).data ?? [];
  }
  // Sources the tracker hasn't been given for that year yet: read the matching paychecks straight from the bank lines.
  const [from, to] = window(incomeMonth);
  for (const s of planSources(sources, y).filter(s => s.bank_match && s.bank_account && !own.some(o => o.name.toLowerCase() === s.name.toLowerCase()))) {
    const t = await db('transactions').select('date, description, amount, account').eq('account', s.bank_account).ilike('description', `${s.bank_match}%`).lt('amount', 0).gte('date', from).lte('date', to);
    txs = txs.concat(t.data ?? []);
  }
  const r = row.data;
  const funding: Funding = r ? {
    net_income: r.net_income && typeof r.net_income === 'object' && !Array.isArray(r.net_income) ? r.net_income : {},
    one_offs: Array.isArray(r.one_offs) ? r.one_offs.map((o: any) => ({ id: String(o.id), name: String(o.name ?? ''), amount: num(o.amount) })) : [],
    checking_balance: num(r.checking_balance), credit_card_due: num(r.credit_card_due),
    excluded_deposits: strings(r.excluded_deposits), bank_sources: strings(r.bank_sources),
  } : EMPTY_FUNDING;
  return { funding, sources, entries, deposits, txs };
}

export function rowsFor(d: MonthFundingData, planMonth: string) {
  const incomeMonth = incomeMonthOf(planMonth);
  return netRows(planSources(d.sources, Number(incomeMonth.slice(0, 4))), d.funding, s => bankAmount(s, incomeMonth, d.sources, d.entries, d.deposits, d.txs));
}

/** The plan month's Total net take home, as the Budget Setup screen shows it (0 when nothing is entered). */
export async function planNetTakeHome(planMonth: string, householdId: string): Promise<number> {
  const d = await fetchMonthFunding(planMonth, householdId);
  return fundingTotals(rowsFor(d, planMonth), d.funding, 0).totalNet;
}

/** The checking deposits the bank check looks at for an income month. Read only. */
export async function fetchCheckDeposits(incomeMonth: string): Promise<CheckTx[]> {
  const [from, to] = window(incomeMonth);
  const { data, error } = await db('transactions').select('id, date, description, amount, account').eq('account', CHECK_ACCOUNT).lt('amount', 0)
    .or(CHECK_MATCHES.map(x => `description.ilike.${x}%`).join(',')).gte('date', from).lte('date', to).order('date');
  if (error) throw error;
  return data ?? [];
}
