import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { isPreviewing } from '@/lib/preview';
import { EMPTY_FUNDING, Funding, incomeMonthOf } from '@/lib/monthFunding';
import { MonthFundingData, fetchCheckDeposits, fetchMonthFunding, rowsFor } from '@/lib/monthFundingData';

const db = (table: string) => (supabase as any).from(table);
const SAVE_DELAY = 500;
const EMPTY: MonthFundingData = { funding: EMPTY_FUNDING, sources: [], entries: [], deposits: [], txs: [] };

/** One plan month's funding inputs (saved quietly as they change) plus the income tracker's sources and bank paychecks, read only. */
export function useMonthFunding(planMonth: string, householdId: string | null) {
  const incomeMonth = incomeMonthOf(planMonth);
  const [data, setData] = useState<MonthFundingData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const pending = useRef<Partial<Funding> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (!householdId) return;
    const next = await fetchMonthFunding(planMonth, householdId);
    if (pending.current) return; // never replace something still being typed
    setData(next);
    setLoading(false);
  }, [householdId, planMonth]);

  useEffect(() => {
    let live = true;
    load();
    // Same paycheck matching the Income tracker runs when it opens, so last month's deposits are current.
    if (!isPreviewing()) (supabase as any).rpc('sync_bank_income').then(({ data: n, error }: any) => { if (live && !error && Number(n) > 0) load(); });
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
    setData(d => ({ ...d, funding: { ...d.funding, ...patch } }));
    pending.current = { ...pending.current, ...patch };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, SAVE_DELAY);
  }, [flush]);

  const rows = useMemo(() => rowsFor(data, planMonth), [data, planMonth]);
  /** The income tracker's amount for a source in the income month (used for sources that don't come through checking). */
  const trackerAmount = useCallback((name: string) => {
    const [y, m] = incomeMonth.split('-').map(Number);
    const own = data.sources.find(s => s.year === y && s.name.toLowerCase() === name.toLowerCase());
    const e = own && data.entries.find(x => x.source_id === own.id && x.month === m);
    return e && Number(e.amount) > 0 ? Number(e.amount) : null;
  }, [data, incomeMonth]);
  const loadCheck = useCallback(() => fetchCheckDeposits(incomeMonth), [incomeMonth]);
  return { loading, funding: data.funding, rows, incomeMonth, update, flush, trackerAmount, loadCheck };
}
