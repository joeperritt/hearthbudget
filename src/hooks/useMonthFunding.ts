import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { isPreviewing } from '@/lib/preview';
import { BankTx, EMPTY_FUNDING, Funding, IncomeDeposit, IncomeEntry, IncomeSource, bankAmount, incomeMonthOf, netRows, planSources } from '@/lib/monthFunding';

const db = (table: string) => (supabase as any).from(table);
const SAVE_DELAY = 500;
const num = (v: unknown) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

/** One plan month's funding inputs (saved quietly as they change) plus the income tracker's sources and bank paychecks, read only. */
export function useMonthFunding(planMonth: string, householdId: string | null) {
  const incomeMonth = incomeMonthOf(planMonth);
  const [funding, setFunding] = useState<Funding>(EMPTY_FUNDING);
  const [sources, setSources] = useState<IncomeSource[]>([]);
  const [entries, setEntries] = useState<IncomeEntry[]>([]);
  const [deposits, setDeposits] = useState<IncomeDeposit[]>([]);
  const [txs, setTxs] = useState<BankTx[]>([]);
  const [loading, setLoading] = useState(true);
  const pending = useRef<Partial<Funding> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (!householdId) return;
    const [y, m] = incomeMonth.split('-').map(Number);
    const [row, src] = await Promise.all([
      db('budget_month_funding').select('net_income, one_offs, checking_balance, credit_card_due').eq('household_id', householdId).eq('month', planMonth).maybeSingle(),
      db('income_sources').select('id, year, name, sort_order, bank_match, bank_account').order('sort_order'),
    ]);
    const all: IncomeSource[] = src.data ?? [];
    const list = planSources(all, y);
    const own = all.filter(s => s.year === y);
    let ent: IncomeEntry[] = [], dep: IncomeDeposit[] = [], bank: BankTx[] = [];
    if (own.length) {
      const e = await db('income_entries').select('id, source_id, month').in('source_id', own.map(s => s.id)).eq('month', m);
      ent = e.data ?? [];
      if (ent.length) dep = (await db('income_deposits').select('entry_id, amount, source, skipped').in('entry_id', ent.map(x => x.id))).data ?? [];
    }
    // Sources the tracker hasn't been given for that year yet: read the matching paychecks straight from the bank lines.
    const day = (d: Date) => d.toISOString().slice(0, 10);
    for (const s of list.filter(s => s.bank_match && s.bank_account && !own.some(o => o.name.toLowerCase() === s.name.toLowerCase()))) {
      const t = await db('transactions').select('date, description, amount, account').eq('account', s.bank_account).ilike('description', `${s.bank_match}%`).lt('amount', 0)
        .gte('date', day(new Date(Date.UTC(y, m - 1, -9)))).lte('date', day(new Date(Date.UTC(y, m, 10))));
      bank = bank.concat(t.data ?? []);
    }
    if (pending.current) return; // never replace something still being typed
    const r = row.data;
    setFunding(r ? {
      net_income: r.net_income && typeof r.net_income === 'object' && !Array.isArray(r.net_income) ? r.net_income : {},
      one_offs: Array.isArray(r.one_offs) ? r.one_offs.map((o: any) => ({ id: String(o.id), name: String(o.name ?? ''), amount: num(o.amount) })) : [],
      checking_balance: num(r.checking_balance), credit_card_due: num(r.credit_card_due),
    } : EMPTY_FUNDING);
    setSources(all); setEntries(ent); setDeposits(dep); setTxs(bank);
    setLoading(false);
  }, [householdId, planMonth, incomeMonth]);

  useEffect(() => {
    let live = true;
    load();
    // Same paycheck matching the Income tracker runs when it opens, so last month's deposits are current.
    if (!isPreviewing()) (supabase as any).rpc('sync_bank_income').then(({ data, error }: any) => { if (live && !error && Number(data) > 0) load(); });
    const again = () => load();
    window.addEventListener('perritt-resume', again);
    return () => { live = false; window.removeEventListener('perritt-resume', again); };
  }, [load]);

  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const patch = pending.current;
    pending.current = null;
    if (!patch || !householdId) return;
    const { error } = await db('budget_month_funding').upsert({ household_id: householdId, month: planMonth, ...patch }, { onConflict: 'household_id,month' });
    if (error) toast.error('Could not save. Please try again.');
  }, [householdId, planMonth]);
  useEffect(() => () => { flush(); }, [flush]);

  const update = useCallback((patch: Partial<Funding>) => {
    setFunding(f => ({ ...f, ...patch }));
    pending.current = { ...pending.current, ...patch };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY);
  }, [flush]);

  const rows = useMemo(
    () => netRows(planSources(sources, Number(incomeMonth.slice(0, 4))), funding, s => bankAmount(s, incomeMonth, sources, entries, deposits, txs)),
    [sources, funding, incomeMonth, entries, deposits, txs],
  );
  return { loading, funding, rows, incomeMonth, update, flush };
}
