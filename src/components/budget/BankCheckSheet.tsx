import { useEffect, useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { CheckRow, CheckTx, NetRow, bankCheck, fmtMoney, monthName } from '@/lib/monthFunding';

const signed = (n: number) => (n > 0 ? `+${fmtMoney(n)}` : n < 0 ? `-${fmtMoney(-n)}` : fmtMoney(0));

interface Props {
  open: boolean;
  incomeMonth: string;
  rows: NetRow[];
  excluded: string[];
  trackerAmount: (name: string) => number | null;
  loadCheck: () => Promise<CheckTx[]>;
  /** Remembers which deposits are left out, straight away. */
  onExclude: (ids: string[]) => void;
  onUse: (check: CheckRow[]) => void;
  onClose: () => void;
}

/** Compares the typed net amounts with what landed in checking for the income month. Changes nothing until "Use bank amounts". */
export function BankCheckSheet({ open, incomeMonth, rows, excluded, trackerAmount, loadCheck, onExclude, onUse, onClose }: Props) {
  const [txs, setTxs] = useState<CheckTx[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!open) return;
    let live = true;
    setTxs(null); setFailed(false);
    loadCheck().then(t => { if (live) setTxs(t); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [open, loadCheck]);
  const check = useMemo(() => (txs ? bankCheck(rows, txs, excluded, incomeMonth, trackerAmount) : []), [txs, rows, excluded, incomeMonth, trackerAmount]);
  const usable = check.some(c => c.total !== null);
  const cell = 'flex flex-col';
  const small = 'text-[11px] uppercase tracking-wider text-muted-foreground';

  return (
    <Sheet open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <SheetContent side="bottom" aria-describedby={undefined} className="rounded-t-2xl lg:max-w-md lg:mx-auto max-h-[90vh] overflow-y-auto">
        <SheetHeader><SheetTitle className="font-display text-left">{monthName(incomeMonth)} income: check against bank</SheetTitle></SheetHeader>
        {failed && <p className="mt-4 text-sm text-destructive">Couldn't load the bank deposits. Please try again.</p>}
        {!failed && !txs && <p className="mt-4 text-sm text-muted-foreground">Checking…</p>}
        <div className="mt-4 space-y-4">
          {check.map(c => (
            <section key={c.name} aria-label={c.name} className="border-t border-border pt-3 first:border-t-0 first:pt-0">
              <h3 className="text-sm font-semibold text-foreground">{c.name}</h3>
              <div className="mt-1.5 grid grid-cols-3 gap-2 text-sm tabular-nums">
                <span className={cell}><span className={small}>Typed</span><span data-testid="typed">{c.typed === null ? '–' : fmtMoney(c.typed)}</span></span>
                <span className={cell}><span className={small}>{c.kind === 'tracker' ? 'Tracker' : 'Bank'}</span><span data-testid="bank">{c.total === null ? '–' : fmtMoney(c.total)}</span></span>
                <span className={cell}><span className={small}>Difference</span>
                  <span data-testid="diff" className={c.diff ? 'font-semibold text-foreground' : 'text-muted-foreground'}>{c.diff === null ? '–' : signed(c.diff)}</span></span>
              </div>
              {c.kind === 'tracker' && c.total === null && <p className="mt-1.5 text-[13px] text-muted-foreground">Not in Income tracker. Your typed amount stays.</p>}
              {c.kind === 'bank' && c.deposits.length === 0 && <p className="mt-1.5 text-[13px] text-muted-foreground">No deposits found. Your typed amount stays.</p>}
              {c.deposits.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {c.deposits.map(d => {
                    const label = `${format(parseISO(d.date), 'MMM d, yyyy')} ${fmtMoney(d.amount)}`;
                    return (
                      <li key={d.id}>
                        <label className="flex items-center gap-3 py-1.5 text-sm">
                          <Checkbox aria-label={label} className="h-5 w-5" checked={d.included}
                            onCheckedChange={on => onExclude(on ? excluded.filter(x => x !== d.id) : [...excluded.filter(x => x !== d.id), d.id])} />
                          <span className={`flex-1 ${d.included ? 'text-foreground' : 'text-muted-foreground'}`}>{format(parseISO(d.date), 'MMM d, yyyy')}</span>
                          <span className={`tabular-nums ${d.included ? 'text-foreground' : 'text-muted-foreground'}`}>{fmtMoney(d.amount)}</span>
                          {!d.included && <span className="text-xs text-muted-foreground">left out</span>}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ))}
        </div>
        <div className="mt-5 flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button className="flex-1" disabled={!usable} onClick={() => onUse(check)}>Use bank amounts</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
