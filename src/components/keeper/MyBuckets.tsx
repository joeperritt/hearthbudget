import { Check } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { BucketGroup, BucketPerson, BucketRow } from '@/lib/myBuckets';

// Same whole-dollar amounts, sizes and colors as the Variable/Fixed category boxes (CategoryCarousel).
const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(Math.abs(n));
const nameSize = (name: string) => (name.length <= 6 ? 'text-[11px]' : name.length <= 10 ? 'text-[10px]' : name.length <= 14 ? 'text-[9px]' : 'text-[8px]');
const CARD = 'w-[100px] h-[110px] shrink-0 lg:w-auto lg:flex-1 lg:min-w-0 lg:max-w-[130px] rounded-xl shadow-sm p-3 flex flex-col justify-between text-left';
const Sign = ({ children }: { children: string }) => (
  <span aria-hidden className="w-3 shrink-0 text-center text-sm text-muted-foreground/70 select-none">{children}</span>
);

function BucketCard({ row, onClick }: { row: BucketRow; onClick: () => void }) {
  const over = row.remaining < 0;
  const done = row.budget > 0 && row.remaining === 0;
  const pct = row.budget > 0 ? Math.min(Math.max(row.spent / row.budget, 0), 1) : 0;
  const tone = over
    ? { bg: 'bg-destructive', label: 'text-destructive-foreground', amount: 'text-destructive-foreground', sub: 'text-destructive-foreground/80' }
    : done
      ? { bg: 'bg-accent/20', label: 'text-accent-foreground', amount: 'text-accent', sub: 'text-accent' }
      : { bg: 'bg-card', label: 'text-muted-foreground', amount: 'text-foreground', sub: 'text-muted-foreground' };
  return (
    <button type="button" onClick={onClick} className={`${CARD} ${tone.bg} cursor-pointer active:scale-95 transition-transform`}>
      <p className={`${nameSize(row.name)} font-semibold uppercase tracking-wide leading-tight ${tone.label}`} style={{ wordBreak: 'break-word' }}>{row.name}</p>
      <div>
        {done ? (
          <>
            <div className="flex items-center gap-1">
              <Check size={14} className="text-accent" strokeWidth={3} />
              <p className={`text-xs font-display font-bold ${tone.amount}`}>{row.kind === 'fixed' ? 'Paid' : 'Done'}</p>
            </div>
            <p className={`text-[10px] mt-0.5 ${tone.sub}`}>$0 left</p>
          </>
        ) : (
          <>
            <p className={`text-lg font-display font-bold tabular-nums leading-none ${tone.amount}`}>{over ? '-' : ''}{money(row.remaining)}</p>
            <p className={`text-[10px] mt-0.5 ${tone.sub}`}>{over ? 'over' : 'left'}</p>
          </>
        )}
      </div>
      {over ? (
        <div className="h-1 rounded-full bg-destructive-foreground/20 overflow-hidden"><div className="h-full rounded-full bg-destructive-foreground/40 w-full" /></div>
      ) : done ? (
        <div className="h-1 rounded-full bg-accent/30 overflow-hidden"><div className="h-full rounded-full bg-accent w-full" /></div>
      ) : (
        <div className="h-1 rounded-full bg-secondary overflow-hidden"><div className="h-full rounded-full transition-all bg-accent" style={{ width: `${pct * 100}%` }} /></div>
      )}
    </button>
  );
}

function TotalCard({ group }: { group: BucketGroup }) {
  const over = group.total < 0;
  return (
    <div data-testid={`bucket-total-${group.key}`} className={`${CARD} lg:!flex-none lg:!w-[120px] ${over ? 'bg-destructive text-destructive-foreground' : 'bg-primary text-primary-foreground'}`}>
      <p className="text-[11px] font-bold uppercase tracking-wide leading-tight">{group.label}</p>
      <div>
        <p className="text-lg font-display font-bold tabular-nums leading-none">{over ? '-' : ''}{money(group.total)}</p>
        <p className="text-[10px] mt-0.5 opacity-80">{over ? 'over' : 'left this month'}</p>
      </div>
      <div className={`h-1 rounded-full ${over ? 'bg-destructive-foreground/40' : 'bg-accent'}`} />
    </div>
  );
}

export function MyBuckets({ groups, person, showOther, onShowOther, onSelectCategory, onSelectFixedExpense }: {
  groups: BucketGroup[]; person: BucketPerson; showOther: boolean; onShowOther: (v: boolean) => void;
  onSelectCategory?: (id: string) => void; onSelectFixedExpense?: (id: string) => void;
}) {
  if (groups.length === 0) return null;
  const toggleLabel = person === 'joe' ? "Show Katie's buckets" : "Show Joe's buckets";
  return (
    <div className="mt-6 mb-2">
      <div className="px-6 flex items-center justify-between">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">My Buckets</h3>
        <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          {toggleLabel}
          <Switch checked={showOther} onCheckedChange={onShowOther} aria-label={toggleLabel} className="scale-75 origin-right" />
        </label>
      </div>
      {groups.map(g => (
        <section key={g.key} aria-label={g.title} className="mt-3">
          <h4 className="px-6 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">{g.title}</h4>
          <div className="overflow-x-auto pl-6 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: 'none' }}>
            <div className="flex items-center gap-1 w-max lg:w-auto min-w-full">
              {g.rows.map((r, i) => (
                <div key={`${r.kind}:${r.id}`} className="contents">
                  {i > 0 && <Sign>+</Sign>}
                  <BucketCard row={r} onClick={() => (r.kind === 'fixed' ? onSelectFixedExpense : onSelectCategory)?.(r.id)} />
                </div>
              ))}
              {/* Total stays in view at the end of the line while the cards scroll under it */}
              <div className="sticky right-0 flex items-center gap-1 pl-1 pr-6 py-1 bg-background lg:flex-none">
                <Sign>=</Sign>
                <TotalCard group={g} />
              </div>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
