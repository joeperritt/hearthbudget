import { Switch } from '@/components/ui/switch';
import { BucketGroup, BucketPerson, BucketRow, fillPct } from '@/lib/myBuckets';

const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(Math.abs(n));

/** A small tile that works like a bar: its background fills from the bottom with what's left; solid red when over. */
function BucketTile({ row, index, onClick }: { row: BucketRow; index: number; onClick: () => void }) {
  const over = row.remaining < 0;
  const amount = money(row.remaining);
  const paid = row.kind === 'fixed' && row.budget > 0 && row.remaining === 0;
  return (
    <button type="button" onClick={onClick} data-testid="bucket-tile"
      className={`relative overflow-hidden h-[53px] rounded-lg shadow-sm px-1 py-1 lg:px-1.5 flex flex-col justify-between text-left cursor-pointer active:scale-95 transition-transform ${over ? 'bg-destructive text-destructive-foreground' : 'bg-card text-foreground'}`}>
      {!over && (
        <span aria-hidden className="absolute inset-x-0 bottom-0 transition-all" style={{ height: `${fillPct(row) * 100}%`, backgroundColor: `hsl(var(--fill-${(index % 4) + 1}))` }} />
      )}
      <span className={`relative ${row.name.length <= 7 ? 'text-[9px]' : 'text-[8px]'} lg:text-[10px] font-semibold leading-[1.1] line-clamp-2`}>{row.name}</span>
      <span className="relative text-[12px] font-display font-bold tabular-nums leading-none whitespace-nowrap">
        {paid ? 'Paid' : <>{over ? '-' : ''}{amount}{over && <span className={`ml-0.5 text-[8px] font-body font-medium ${amount.length > 4 ? 'hidden lg:inline' : ''}`}>over</span>}</>}
      </span>
    </button>
  );
}

function TotalCard({ group }: { group: BucketGroup }) {
  const over = group.total < 0;
  return (
    <div data-testid={`bucket-total-${group.key}`} className={`w-[100px] h-[110px] shrink-0 rounded-xl shadow-sm p-3 flex flex-col justify-between text-left ${over ? 'bg-destructive text-destructive-foreground' : 'bg-primary text-primary-foreground'}`}>
      <p className="text-[11px] font-bold uppercase tracking-wide leading-tight">{group.label}</p>
      <div>
        <p className="text-lg font-display font-bold tabular-nums leading-none">{over ? '-' : ''}{money(group.total)}</p>
        <p className="text-[10px] mt-0.5 opacity-80">{over ? 'over' : group.totalNote ?? 'left'}</p>
      </div>
    </div>
  );
}

/** One line: [TOTAL] = two rows of small tiles. The total stays pinned on the left if the tiles scroll. */
export function BucketLine({ group, onSelect, hideTitle = false }: { group: BucketGroup; onSelect: (row: BucketRow) => void; hideTitle?: boolean }) {
  const cols = Math.max(1, Math.ceil(group.rows.length / 2));
  return (
    <section aria-label={group.title} className="mt-3">
      {!hideTitle && <h4 className="px-6 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">{group.title}</h4>}
      <div className={`overflow-x-auto [&::-webkit-scrollbar]:hidden ${hideTitle ? 'mt-2' : ''}`} style={{ scrollbarWidth: 'none' }}>
        <div className="flex items-center w-max min-w-full pr-6">
          <div className="sticky left-0 z-10 flex items-center gap-1 pl-6 pr-1 py-1 bg-background">
            <TotalCard group={group} />
            <span aria-hidden className="w-3 shrink-0 text-center text-sm text-muted-foreground/70 select-none">=</span>
          </div>
          <div className="grid gap-1 [--tile-w:54px] lg:[--tile-w:92px]" style={{ gridTemplateColumns: `repeat(${cols}, var(--tile-w))` }}>
            {group.rows.map((r, i) => <BucketTile key={`${r.kind}:${r.id}`} row={r} index={i} onClick={() => onSelect(r)} />)}
          </div>
        </div>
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
        <BucketLine key={g.key} group={g} onSelect={r => (r.kind === 'fixed' ? onSelectFixedExpense : onSelectCategory)?.(r.id)} />
      ))}
    </div>
  );
}
