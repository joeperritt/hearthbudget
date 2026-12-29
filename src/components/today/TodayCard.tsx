import type { ReactNode } from 'react';

/** The quiet card treatment shared by every Today section. */
export function TodayCard({ label, aside, children, className = '' }: { label: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-label={label} className={`bg-card rounded-2xl shadow-sm border border-border/60 p-4 lg:p-5 ${className}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</h2>
        {aside && <span className="text-xs text-muted-foreground">{aside}</span>}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}
