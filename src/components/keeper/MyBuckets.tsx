import { Check } from 'lucide-react';
import { ProgressBar } from './ProgressBar';
import { Switch } from '@/components/ui/switch';
import { BucketGroup, BucketPerson } from '@/lib/myBuckets';

const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(Math.abs(n));
const leftLabel = (n: number) => (n < 0 ? `-${money(n)} over` : `${money(n)} left`);

export function MyBuckets({ groups, person, showOther, onShowOther, onSelectCategory, onSelectFixedExpense }: {
  groups: BucketGroup[]; person: BucketPerson; showOther: boolean; onShowOther: (v: boolean) => void;
  onSelectCategory?: (id: string) => void; onSelectFixedExpense?: (id: string) => void;
}) {
  if (groups.length === 0) return null;
  const toggleLabel = person === 'joe' ? "Show Katie's buckets" : "Show Joe's buckets";
  return (
    <div className="px-6 mt-6 mb-6">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">My Buckets</h3>
        <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
          {toggleLabel}
          <Switch checked={showOther} onCheckedChange={onShowOther} aria-label={toggleLabel} className="scale-75 origin-right" />
        </label>
      </div>
      <div className="space-y-3">
        {groups.map(g => (
          <section key={g.key} className="bg-card rounded-lg shadow-sm overflow-hidden" aria-label={g.title}>
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-border">
              <h4 className="text-sm font-semibold text-foreground">{g.title}</h4>
              <span className={`text-sm font-bold tabular-nums ${g.total < 0 ? 'text-destructive' : 'text-foreground'}`}>{leftLabel(g.total)}</span>
            </div>
            <ul className="divide-y divide-border">
              {g.rows.map(r => {
                const paid = r.kind === 'fixed' && r.remaining === 0 && r.budget > 0;
                return (
                  <li key={`${r.kind}:${r.id}`}>
                    <button
                      onClick={() => (r.kind === 'fixed' ? onSelectFixedExpense : onSelectCategory)?.(r.id)}
                      className="w-full px-4 py-2.5 text-left active:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm text-foreground truncate">{r.name}</span>
                        {paid ? (
                          <span className="flex items-center gap-1 text-sm font-medium text-accent"><Check size={14} strokeWidth={3} /> Paid</span>
                        ) : (
                          <span className={`text-sm font-medium tabular-nums ${r.remaining < 0 ? 'text-destructive' : 'text-foreground'}`}>{leftLabel(r.remaining)}</span>
                        )}
                      </div>
                      <ProgressBar value={r.spent} max={r.budget} className="mt-1.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
