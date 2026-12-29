import { useEffect, useMemo, useState } from 'react';
import { isPreviewing } from '@/lib/preview';
import { supabase } from '@/integrations/supabase/client';
import { Plus, X } from 'lucide-react';
import { SubHeader, YearSelect } from './SubHeader';
import { DepositsDialog } from './DepositsDialog';
import { useTable, db, run } from '@/hooks/useRetreatData';
import { fmtCents } from '@/lib/netWorth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

interface Source { id: string; year: number; name: string; sort_order: number; deposits_per_month: number }
interface Deposit { id: string; entry_id: string; label: string; amount: number; sort_order: number; source?: string; skipped?: boolean }

/** Adds any bank paychecks matching an income source's bank rule (idempotent; never re-adds removed ones). */
export async function syncBankIncome(): Promise<number> {
  if (isPreviewing()) return 0;
  const { data, error } = await (supabase as any).rpc('sync_bank_income');
  return error ? 0 : Number(data ?? 0);
}
interface Entry { id: string; source_id: string; month: number; amount: number }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function IncomeView({ onBack }: { onBack: () => void }) {
  const sources = useTable<Source>('income_sources', 'sort_order');
  const entries = useTable<Entry>('income_entries', 'month');
  const deposits = useTable<Deposit>('income_deposits', 'sort_order');
  useEffect(() => { syncBankIncome().then(n => { if (n > 0) { entries.reload(); deposits.reload(); } }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [settings, setSettings] = useState<{ s: Source; n: string } | null>(null);
  const thisYear = new Date().getFullYear();
  const years = useMemo(() => [...new Set([...sources.rows.map(s => s.year), thisYear, thisYear + 1])].sort((a, b) => b - a), [sources.rows, thisYear]);
  const [year, setYear] = useState<number | null>(null);
  const y = year ?? (sources.rows.length ? Math.max(...sources.rows.map(s => s.year)) : thisYear);
  const cols = sources.rows.filter(s => s.year === y);
  const val = (sid: string, m: number) => entries.rows.find(e => e.source_id === sid && e.month === m);
  const [edit, setEdit] = useState<{ s: Source; m: number } | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [remove, setRemove] = useState<Source | null>(null);

  const rowTotal = (m: number) => cols.reduce((t, s) => t + Number(val(s.id, m)?.amount ?? 0), 0);
  const colTotal = (s: Source) => entries.rows.filter(e => e.source_id === s.id).reduce((t, e) => t + Number(e.amount), 0);
  const grand = cols.reduce((t, s) => t + colTotal(s), 0);
  const sticky = 'sticky left-0 z-10 bg-inherit';

  return (
    <div className="max-w-4xl mx-auto pb-12">
      <SubHeader title="Income" onBack={onBack} right={<YearSelect years={years} value={y} onChange={setYear} />} />
      <div className="px-6 mt-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{y} total <span className="font-semibold text-foreground tabular-nums">${fmtCents(grand)}</span></p>
        <Button variant="ghost" size="sm" onClick={() => setAdding(true)}><Plus size={14} className="mr-1" />Source</Button>
      </div>
      <div className="mt-3 overflow-x-auto border-y border-border">
        <table className="w-full text-sm text-foreground">
          <thead><tr className="bg-background border-b-2 border-foreground/70">
            <th className={`${sticky} px-3 py-2 text-left font-display`}>Month</th>
            {cols.map(s => (
              <th key={s.id} className="px-3 py-2 text-right font-semibold min-w-[120px]">
                <span className="inline-flex items-start gap-1"><button onClick={() => setSettings({ s, n: String(s.deposits_per_month ?? 1) })} className="hover:underline">{s.name}</button><button aria-label={`Remove ${s.name}`} onClick={() => setRemove(s)} className="text-muted-foreground hover:text-destructive"><X size={12} /></button></span>
              </th>
            ))}
            <th className="px-3 py-2 text-right font-semibold">Total</th>
          </tr></thead>
          <tbody>
            {MONTHS.map((label, i) => (
              <tr key={label} className={i % 2 ? 'bg-secondary/40' : 'bg-background'}>
                <td className={`${sticky} px-3 py-1.5 font-medium`}>{label}</td>
                {cols.map(s => { const e = val(s.id, i + 1); return (
                  <td key={s.id} className="px-3 py-1.5 text-right tabular-nums whitespace-nowrap">
                    <button onClick={() => setEdit({ s, m: i + 1 })} className="tabular-nums hover:underline">{e ? fmtCents(Number(e.amount)) : '–'}</button>
                  </td>); })}
                <td className="px-3 py-1.5 text-right tabular-nums whitespace-nowrap font-medium">{cols.some(s => val(s.id, i + 1)) ? fmtCents(rowTotal(i + 1)) : '–'}</td>
              </tr>
            ))}
            <tr className="bg-background border-t-2 border-foreground/70">
              <td className={`${sticky} px-3 py-2 font-bold font-display`}>Total</td>
              {cols.map(s => <td key={s.id} className="px-3 py-2 text-right tabular-nums whitespace-nowrap font-semibold">{fmtCents(colTotal(s))}</td>)}
              <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap font-bold">{fmtCents(grand)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {cols.length === 0 && !sources.loading && <p className="px-6 mt-3 text-sm text-muted-foreground">No income sources for {y} yet. Add one to start.</p>}

      <DepositsDialog open={!!edit} title={edit ? `${edit.s.name} · ${MONTHS[edit.m - 1]} ${y}` : ''} slots={edit?.s.deposits_per_month ?? 1}
        initial={(() => { if (!edit) return []; const e = val(edit.s.id, edit.m); if (!e) return [];
          const all = deposits.rows.filter(x => x.entry_id === e.id); const d = all.filter(x => !x.skipped).sort((a, b) => a.sort_order - b.sort_order);
          return d.length || all.length ? d.map(x => ({ id: x.id, label: x.label, amount: String(x.amount), bank: x.source === 'bank' })) : [{ label: 'Paycheck 1', amount: String(e.amount) }]; })()}
        onClose={() => setEdit(null)} onSave={async rows => {
          if (!edit) return;
          const keep = rows.filter(r => r.amount != null);
          let e = val(edit.s.id, edit.m);
          const old = e ? deposits.rows.filter(x => x.entry_id === e!.id && !x.skipped) : [];
          if (keep.length && !e) {
            const { data, error } = await db('income_entries').insert({ source_id: edit.s.id, month: edit.m, amount: keep.reduce((t, r) => t + (r.amount ?? 0), 0) }).select().single();
            if (error || !data) { await run(Promise.resolve({ error })); return; }
            e = data as Entry;
          }
          for (const [i, r] of keep.entries()) {
            const row = { label: r.label || `Paycheck ${i + 1}`, amount: r.amount, sort_order: i };
            if (r.id && old.some(o => o.id === r.id)) await run(db('income_deposits').update(row).eq('id', r.id));
            else await run(db('income_deposits').insert({ ...row, entry_id: e!.id }));
          }
          const gone = old.filter(o => !keep.some(r => r.id === o.id));
          for (const o of gone) await run(o.source === 'bank' ? db('income_deposits').update({ skipped: true }).eq('id', o.id) : db('income_deposits').delete().eq('id', o.id));
          if (!keep.length && e && old.length === 0) await run(db('income_entries').delete().eq('id', e.id));
          await Promise.all([entries.reload(), deposits.reload()]);
        }} />

      <Dialog open={!!settings} onOpenChange={o => !o && setSettings(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="font-display">{settings?.s.name}</DialogTitle></DialogHeader>
          <label className="text-sm text-muted-foreground">Deposits per month
            <Input className="mt-1" inputMode="numeric" value={settings?.n ?? ''} onChange={e => settings && setSettings({ ...settings, n: e.target.value })} />
          </label>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSettings(null)}>Cancel</Button>
            <Button disabled={!settings || !/^[1-6]$/.test(settings.n.trim())} onClick={async () => {
              if (settings && await run(db('income_sources').update({ deposits_per_month: Number(settings.n) }).eq('id', settings.s.id))) { setSettings(null); sources.reload(); }
            }}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="font-display">Add income source for {y}</DialogTitle></DialogHeader>
          <Input placeholder="Name (e.g. Joe Bonus)" value={name} onChange={e => setName(e.target.value)} maxLength={60} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
            <Button disabled={!name.trim()} onClick={async () => {
              if (await run(db('income_sources').insert({ year: y, name: name.trim(), sort_order: cols.length }))) { setName(''); setAdding(false); sources.reload(); }
            }}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!remove} onOpenChange={o => !o && setRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {remove?.name}?</AlertDialogTitle>
            <AlertDialogDescription>This removes the source and its {y} amounts.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={async () => {
              if (remove) await run(db('income_sources').delete().eq('id', remove.id));
              setRemove(null); sources.reload(); entries.reload();
            }}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
