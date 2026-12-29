import { Check } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { BucketGroup, BucketPerson, BucketRow, fillPct, groupFillPct } from '@/lib/myBuckets';

/** Whole dollars, except amounts under a dollar, which keep their cents so a few cents over never reads as "$0". */
const money = (n: number) => {
  const a = Math.abs(n), small = a > 0 && a < 1;
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: small ? 2 : 0, maximumFractionDigits: small ? 2 : 0 }).format(a);
};

const OverDot = () => <span aria-hidden className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" />;

/** A rounded chip, sized to its text. A soft tint behind it shrinks as the money is spent. */
function BucketChip({ row, index, onClick }: { row: BucketRow; index: number; onClick: () => void }) {
  const over = row.remaining < 0, zero = row.remaining === 0;
  const state = over ? `${money(row.remaining)} over` : zero ? '$0 left' : `${money(row.remaining)} left`;
  return (
    <button type="button" onClick={onClick} data-testid="bucket-tile" aria-label={`${row.name}: ${state}`}
      className="relative overflow-hidden inline-flex items-center gap-2 min-h-9 max-w-full rounded-full border border-border bg-background px-3 py-1.5 text-[13px] leading-tight text-left cursor-pointer active:scale-[0.97] transition-transform">
      {!over && !zero && (
        <span aria-hidden className="absolute inset-y-0 left-0 transition-all" style={{ width: `${fillPct(row) * 100}%`, backgroundColor: `hsl(var(--fill-${(index % 4) + 1}) / 0.6)` }} />
      )}
      <span className="relative font-medium text-foreground">{row.name}</span>
      {over ? (
        <span className="relative inline-flex items-center gap-1 font-semibold tabular-nums text-destructive whitespace-nowrap">
          <OverDot />−{money(row.remaining)}<span className="font-normal">over</span>
        </span>
      ) : zero ? (
        <span className="relative inline-flex items-center gap-0.5 tabular-nums text-muted-foreground whitespace-nowrap"><Check size={13} aria-hidden />$0</span>
      ) : (
        <span className="relative font-semibold tabular-nums text-foreground whitespace-nowrap">{money(row.remaining)}</span>
      )}
    </button>
  );
}

/** Small ring: how much of the group's budget is left. Empty when the group is over. */
function LeftRing({ pct }: { pct: number }) {
  const r = 15, c = 2 * Math.PI * r;
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" className="shrink-0 -rotate-90" role="img" aria-label={`${Math.round(pct * 100)}% left`}>
      <circle cx="20" cy="20" r={r} fill="none" strokeWidth="5" stroke="hsl(var(--muted))" />
      {pct > 0 && <circle cx="20" cy="20" r={r} fill="none" strokeWidth="5" strokeLinecap="round" stroke="hsl(var(--accent))" strokeDasharray={`${c * pct} ${c}`} className="transition-all" />}
    </svg>
  );
}

/** One group as a card: name, total left (or over, in red text), a ring, then the categories as wrapping chips. */
export function BucketCard({ group, onSelect, className = '' }: { group: BucketGroup; onSelect: (row: BucketRow) => void; className?: string }) {
  const over = group.total < 0;
  return (
    <section aria-label={group.title} className={`bg-card rounded-2xl shadow-sm border border-border/60 p-4 lg:p-5 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0" data-testid={`bucket-total-${group.key}`}>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{group.label}</p>
          <p className={`mt-1 flex items-baseline gap-1.5 ${over ? 'text-destructive' : 'text-foreground'}`}>
            {over && <span className="self-center"><OverDot /></span>}
            <span className="font-display text-[26px] leading-none font-semibold tabular-nums">{over ? '−' : ''}{money(group.total)}</span>
            <span className={`text-sm ${over ? '' : 'text-muted-foreground'}`}>{over ? 'over' : group.totalNote ?? 'left'}</span>
          </p>
        </div>
        <LeftRing pct={groupFillPct(group)} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {group.rows.map((r, i) => <BucketChip key={`${r.kind}:${r.id}`} row={r} index={i} onClick={() => onSelect(r)} />)}
      </div>
    </section>
  );
}

export function MyBuckets({ groups, person, showOther, onShowOther, onSelectCategory, onSelectFixedExpense }: {
  groups: BucketGroup[]; person: BucketPerson; showOther: boolean; onShowOther: (v: boolean) => void;
  onSelectCategory?: (id: string) => void; onSelectFixedExpense?: (id: string) => void;
}) {
  if (groups.length === 0) return null;
  const toggleLabel = person === 'joe' ? "Show Katie's buckets" : "Show Joe's buckets";
  // Desktop: two columns. With an odd number of cards, Household (the longest) takes a full row so no half stays empty.
  const odd = groups.length % 2 === 1;
  return (
    <div className="mt-6 mb-2 px-6">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">My Buckets</h3>
        <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          {toggleLabel}
          <Switch checked={showOther} onCheckedChange={onShowOther} aria-label={toggleLabel} className="scale-75 origin-right" />
        </label>
      </div>
      <div className="mt-3 grid gap-3 lg:gap-4 lg:grid-cols-2 lg:grid-flow-dense">
        {groups.map(g => (
          <BucketCard key={g.key} group={g} className={odd && g.key === 'household' ? 'lg:col-span-2' : ''}
            onSelect={r => (r.kind === 'fixed' ? onSelectFixedExpense : onSelectCategory)?.(r.id)} />
        ))}
      </div>
    </div>
  );
}
