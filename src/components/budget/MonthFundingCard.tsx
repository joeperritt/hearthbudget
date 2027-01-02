import { useEffect, useState } from 'react';
import { Landmark, Plus, X } from 'lucide-react';
import { BankCheckSheet } from './BankCheckSheet';
import { useMonthFunding } from '@/hooks/useMonthFunding';
import { applyBankCheck, cents, checkKind, fmtMoney, fundingTotals, leftInSavingsLine, monthName, parseMoney } from '@/lib/monthFunding';

const plain = (n: number) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const heading = 'text-xs font-semibold text-muted-foreground uppercase tracking-wider';

/** A dollars-and-cents box: number keypad on iPhone, reports each change, tidies to 1,234.50 when left. */
function MoneyInput({ label, value, fallback = null, onChange, disabled }: { label: string; value: number | null; fallback?: number | null; onChange: (n: number | null) => void; disabled?: boolean }) {
  const [text, setText] = useState<string | null>(null);
  const shown = value ?? fallback;
  return (
    <span className="flex items-center gap-1 shrink-0">
      <span className="text-sm text-muted-foreground">$</span>
      <input
        type="text" inputMode="decimal" autoComplete="off" aria-label={label} disabled={disabled} placeholder="0.00"
        value={text ?? (shown === null ? '' : plain(shown))}
        onFocus={e => { setText(shown === null ? '' : String(shown)); const el = e.currentTarget; requestAnimationFrame(() => el.select()); }}
        onChange={e => { const t = e.target.value.replace(/[^0-9.,-]/g, ''); setText(t); onChange(parseMoney(t)); }}
        onBlur={() => setText(null)}
        className="w-28 rounded-md border border-border bg-background px-2 py-1.5 text-right text-base font-medium tabular-nums text-foreground outline-none transition-colors focus:border-accent disabled:border-transparent disabled:bg-transparent disabled:opacity-80"
      />
    </span>
  );
}

interface Props {
  planMonth: string;
  householdId: string | null;
  budgetTotal: number;
  /** The groups that add up to the budget total, as the page already shows them. */
  breakdown: { label: string; amount: number }[];
  readOnly?: boolean;
  /** Reports the month's Total net take home once it is loaded, and whenever it changes. */
  onTotalNet?: (total: number) => void;
}

/** Top of a month's plan: last month's net income, the budget it funds, what is left, and the 1st-of-the-month transfer. */
export function MonthFundingCard({ planMonth, householdId, budgetTotal, breakdown, readOnly, onTotalNet }: Props) {
  const { loading, funding, rows, incomeMonth, update, flush, trackerAmount, loadCheck } = useMonthFunding(planMonth, householdId);
  const [checking, setChecking] = useState(false);
  const total = cents(budgetTotal);
  const { totalNet, leftInSavings, move, transferNeeded } = fundingTotals(rows, funding, total);
  const transferReady = funding.checking_balance !== null || funding.credit_card_due !== null;
  const setNet = (name: string, n: number | null) => {
    const next = { ...funding.net_income };
    if (n === null) delete next[name]; else next[name] = n;
    // Typing over an amount means it no longer comes from the bank.
    update({ net_income: next, bank_sources: funding.bank_sources.filter(x => x !== name) });
  };
  useEffect(() => { if (!loading) onTotalNet?.(totalNet); }, [loading, totalNet]); // eslint-disable-line react-hooks/exhaustive-deps
  const fromBank = (name: string) => funding.bank_sources.includes(name);
  const setOneOff = (id: string, patch: { name?: string; amount?: number | null }) =>
    update({ one_offs: funding.one_offs.map(o => (o.id === id ? { ...o, ...patch } : o)) });
  const row = 'flex items-center justify-between gap-3';

  return (
    <div className="bg-card rounded-xl shadow-sm p-4 space-y-4" aria-busy={loading} onBlur={() => { flush(); }}>
      <section aria-label="Net income">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className={heading}>{monthName(incomeMonth)} net income</h2>
          <span className="text-xs text-muted-foreground">funds {monthName(planMonth)}</span>
        </div>
        <div className="mt-3 space-y-2">
          {rows.map(r => (
            <div key={r.name} className={row}>
              <span className="min-w-0 text-sm text-foreground">
                <span className="block break-words">{r.name}</span>
                {fromBank(r.name) && (r.typed !== null || r.bank)
                  ? <span className="mt-0.5 block text-xs text-muted-foreground">{checkKind(r.name) === 'tracker' ? 'from Income tracker' : 'from bank'}</span>
                  : r.bank && (
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    {r.typed === null
                      ? <span>{r.auto === null ? 'from bank · no paychecks yet' : 'from bank'}</span>
                      : <>
                          <span>edited{r.auto !== null && ` · bank ${fmtMoney(r.auto)}`}</span>
                          {!readOnly && <button type="button" className="font-medium text-accent underline underline-offset-2" onClick={() => setNet(r.name, null)}>Use bank amount</button>}
                        </>}
                  </span>
                )}
              </span>
              <MoneyInput label={`${r.name} net`} value={r.typed} fallback={r.bank ? r.auto : null} disabled={readOnly} onChange={n => setNet(r.name, n)} />
            </div>
          ))}
          {funding.one_offs.map(o => (
            <div key={o.id} className={row}>
              <span className="flex min-w-0 flex-1 items-center gap-1">
                <input
                  type="text" aria-label="One-off income name" placeholder="Name" maxLength={60} disabled={readOnly} value={o.name}
                  onChange={e => setOneOff(o.id, { name: e.target.value })}
                  className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1.5 text-base text-foreground outline-none focus:border-accent disabled:border-transparent disabled:bg-transparent"
                />
                {!readOnly && (
                  <button type="button" aria-label={`Remove ${o.name || 'one-off income'}`} className="p-1.5 text-muted-foreground hover:text-destructive" onClick={() => update({ one_offs: funding.one_offs.filter(x => x.id !== o.id) })}>
                    <X size={14} />
                  </button>
                )}
              </span>
              <MoneyInput label={`${o.name || 'One-off income'} amount`} value={o.amount} disabled={readOnly} onChange={n => setOneOff(o.id, { amount: n })} />
            </div>
          ))}
          {!readOnly && funding.one_offs.length < 30 && (
            <button type="button" className="inline-flex items-center gap-1 text-sm font-medium text-accent active:scale-95 transition-transform"
              onClick={() => update({ one_offs: [...funding.one_offs, { id: crypto.randomUUID(), name: '', amount: null }] })}>
              <Plus size={14} /> Add income
            </button>
          )}
          {!readOnly && rows.some(r => checkKind(r.name)) && (
            <button type="button" className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-border py-2 text-sm font-medium text-foreground active:scale-[0.99] transition-transform"
              onClick={() => { flush(); setChecking(true); }}>
              <Landmark size={14} /> Check against bank
            </button>
          )}
        </div>
        <div className={`${row} mt-3 border-t border-border pt-3`}>
          <span className="text-sm font-bold text-foreground">Total net take home</span>
          <span data-testid="total-net" className="text-base font-bold tabular-nums text-foreground">{fmtMoney(totalNet)}</span>
        </div>
      </section>
      <BankCheckSheet open={checking} incomeMonth={incomeMonth} rows={rows} excluded={funding.excluded_deposits} trackerAmount={trackerAmount} loadCheck={loadCheck}
        onExclude={ids => update({ excluded_deposits: ids })}
        onUse={check => { update(applyBankCheck(funding, check, rows)); flush(); setChecking(false); }}
        onClose={() => setChecking(false)} />

      <section aria-label="Budget" className="border-t border-border pt-4">
        <h2 className={heading}>Budget</h2>
        <div className="mt-2 space-y-1">
          {breakdown.map(b => (
            <div key={b.label} className={row}>
              <span className="text-sm text-muted-foreground">{b.label}</span>
              <span className="text-sm tabular-nums text-muted-foreground">{fmtMoney(b.amount)}</span>
            </div>
          ))}
        </div>
        <div className={`${row} mt-2`}>
          <span className="text-sm font-semibold text-foreground">Total budget for {monthName(planMonth)}</span>
          <span data-testid="budget-total" className="text-base font-semibold tabular-nums text-foreground">{fmtMoney(total)}</span>
        </div>
      </section>

      <section aria-label="1st of the month transfer" className="border-t border-border pt-4">
        <h2 className={heading}>1st of the month transfer</h2>
        <div className="mt-3 space-y-2">
          <div className={row}>
            <span className="text-sm text-foreground">Checking balance</span>
            <MoneyInput label="Checking balance" value={funding.checking_balance} disabled={readOnly} onChange={n => update({ checking_balance: n })} />
          </div>
          <div className={row}>
            <span className="text-sm text-foreground">Credit card due</span>
            <MoneyInput label="Credit card due" value={funding.credit_card_due} disabled={readOnly} onChange={n => update({ credit_card_due: n })} />
          </div>
        </div>
        <div className="mt-3 rounded-lg bg-secondary/60 px-3 py-3">
          <p className="text-sm font-semibold text-foreground">Move to checking</p>
          {!transferReady
            ? <p className="mt-0.5 text-sm text-muted-foreground">Enter the checking balance and credit card due.</p>
            : transferNeeded
              ? <p data-testid="move-to-checking" className="font-display text-3xl font-bold tabular-nums text-foreground">{fmtMoney(move)}</p>
              : <p data-testid="move-to-checking" className="font-display text-2xl font-bold text-foreground">No transfer needed</p>}
          <p className="mt-1 text-xs text-muted-foreground">Credit card due + total budget − checking balance</p>
        </div>
      </section>

      <section aria-label="Left in savings" className="border-t border-border pt-4">
        <div className={row}>
          <h2 className={heading}>Left in savings</h2>
          {leftInSavings !== null && (
            <span data-testid="left-in-savings" className={`text-lg font-bold tabular-nums ${leftInSavings >= 0 ? 'text-green-600 dark:text-green-400' : 'text-destructive'}`}>
              {leftInSavings < 0 ? '-' : ''}{fmtMoney(Math.abs(leftInSavings))}
            </span>
          )}
        </div>
        <p className={`mt-1 text-sm ${leftInSavings === null ? 'text-muted-foreground' : leftInSavings >= 0 ? 'text-green-600 dark:text-green-400' : 'text-destructive'}`}>
          {leftInSavings === null ? "Enter checking and card balances to see what's left" : leftInSavingsLine(leftInSavings)}
        </p>
      </section>
    </div>
  );
}
