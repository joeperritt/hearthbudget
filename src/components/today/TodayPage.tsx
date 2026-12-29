import { ReactNode, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Check, ChevronRight, ExternalLink, Sun } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useAuth } from '@/hooks/useAuth';
import { useMorningBriefs } from '@/hooks/useMorningBriefs';
import { useDailyGoals } from '@/hooks/useDailyGoals';
import { HomeListItem, useHomeList } from '@/hooks/useHomeList';
import { addDays, nyToday } from '@/lib/habits';
import { MorningBrief, fmtPosted, focusDoneAt, focusDoneCount, safeUrl } from '@/lib/brief';
import { CheckTarget, buildCheckChips } from '@/lib/todayCheck';

const fmtDay = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
const fmtShort = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
function fmtTime(t: string | null) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h >= 12 ? 'pm' : 'am'}`;
}

function Card({ label, aside, children, className = '' }: { label: string; aside?: ReactNode; children: ReactNode; className?: string }) {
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

function Tick({ on, onClick, label }: { on: boolean; onClick?: () => void; label: string }) {
  const cls = `mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${on ? 'bg-accent border-accent text-accent-foreground' : 'border-muted-foreground/40'}`;
  const mark = on && <Check size={12} strokeWidth={3} />;
  return onClick
    ? <button role="checkbox" aria-checked={on} aria-label={label} onClick={onClick} className={`${cls} active:scale-95`}>{mark}</button>
    : <span role="img" aria-label={on ? 'Done' : 'Not done'} className={cls}>{mark}</span>;
}

function FocusList({ brief, onToggle }: { brief: MorningBrief; onToggle?: (title: string, done: boolean) => void }) {
  return (
    <ul className="space-y-3">
      {brief.focus.map((f, i) => {
        const done = !!focusDoneAt(brief, f.title);
        return (
          <li key={`${i}:${f.title}`} className="flex items-start gap-3">
            <Tick on={done} label={f.title} onClick={onToggle ? () => onToggle(f.title, !done) : undefined} />
            <span className="min-w-0 flex-1">
              <span className={`block text-[15px] leading-snug break-words ${done ? 'line-through text-muted-foreground/70' : 'text-foreground'}`}>{f.title}</span>
              {f.note && <span className="block text-[13px] text-muted-foreground break-words">{f.note}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function NewsList({ brief }: { brief: MorningBrief }) {
  return (
    <ul className="divide-y divide-border/70">
      {brief.news.map((n, i) => {
        const href = safeUrl(n.url);
        const inner = (
          <>
            <span className="block text-[15px] font-medium leading-snug text-foreground break-words">{n.headline}</span>
            {n.why && <span className="mt-0.5 block text-[13px] text-muted-foreground break-words">{n.why}</span>}
            {n.source && (
              <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {n.source}{href && <ExternalLink size={11} aria-hidden="true" />}
              </span>
            )}
          </>
        );
        return (
          <li key={`${i}:${n.headline}`} className="py-3 first:pt-0 last:pb-0">
            {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="block rounded-lg -mx-1 px-1 hover:bg-muted/50 active:bg-muted/60">{inner}</a> : <div>{inner}</div>}
          </li>
        );
      })}
    </ul>
  );
}

function BriefBody({ text }: { text: string }) {
  return (
    <div className="text-sm text-foreground break-words [&_p]:my-1.5 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5 [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_h1]:mt-2 [&_h2]:mt-2 [&_h3]:mt-2 [&_a]:underline">
      <ReactMarkdown>{text}</ReactMarkdown>
    </div>
  );
}

export interface TodayPageProps {
  unassignedCount: number;
  /** Buckets with less than $0 left; null while the budget is still loading. */
  overBuckets: { name: string; remaining: number }[] | null;
  onOpen: (target: CheckTarget) => void;
  today?: string;
}

/** Joe's Today tab: the day's brief from Claude, plus a live check of the app and his to dos from Claude. */
export function TodayPage({ unassignedCount, overBuckets, onOpen, today = nyToday() }: TodayPageProps) {
  const { user } = useAuth();
  const { briefs, loading, toggleFocus } = useMorningBriefs();
  const { habits, logs } = useDailyGoals();
  const todo = useHomeList('todo');
  const [pastDay, setPastDay] = useState<MorningBrief | null>(null);

  const brief = briefs.find(b => b.brief_date === today);
  const past = briefs.filter(b => b.brief_date < today);
  const chips = useMemo(
    () => buildCheckChips({ habits, logs, today, userId: user?.id, overBuckets, unassigned: unassignedCount, todos: todo.items }),
    [habits, logs, today, user?.id, overBuckets, unassignedCount, todo.items],
  );
  // Open to dos Claude added, plus any checked off today so a tap doesn't make the row vanish.
  const fromClaude = useMemo(() => todo.items
    .filter(i => i.source === 'claude' && i.user_id === user?.id && (!i.completed || (i.completed_at && nyToday(new Date(i.completed_at)) === today)))
    .sort((a, b) => Number(a.completed) - Number(b.completed) || ((a.due_date ?? '9') + (a.due_time ?? '99')).localeCompare((b.due_date ?? '9') + (b.due_time ?? '99'))),
    [todo.items, user?.id, today]);
  const dueLabel = (i: HomeListItem) => {
    if (!i.due_date) return 'No date';
    const day = i.due_date === today ? 'Today' : i.due_date === addDays(today, 1) ? 'Tomorrow' : fmtShort(i.due_date);
    return [day, fmtTime(i.due_time)].filter(Boolean).join(' · ');
  };
  const posted = brief ? fmtPosted(brief.posted_at) : null;
  const doneCount = brief ? focusDoneCount(brief) : 0;

  return (
    <div className="max-w-lg lg:max-w-none mx-auto px-6 pt-6 safe-top pb-16 lg:pb-0">
      <header>
        <p className="text-xs text-muted-foreground">{fmtDay(today)}</p>
        <h1 className="mt-1 font-display text-2xl lg:text-3xl font-semibold text-foreground break-words">{brief?.title || 'Today'}</h1>
        {posted && <p className="mt-1 text-xs text-muted-foreground">Updated {posted}</p>}
        {brief?.summary && <p className="mt-2 text-[15px] leading-relaxed text-foreground/90 break-words lg:max-w-3xl">{brief.summary}</p>}
      </header>

      <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="contents lg:flex lg:flex-1 lg:min-w-0 lg:flex-col lg:gap-4">
          {!brief && (
            <section aria-label="No brief yet" className="order-1 lg:order-none bg-card rounded-2xl shadow-sm border border-border/60 p-5 flex items-center gap-3">
              <Sun size={20} className="text-accent shrink-0" />
              <p className="text-sm text-muted-foreground">{loading ? 'Loading your brief…' : 'Your brief usually arrives around 5:30 AM.'}</p>
            </section>
          )}
          {brief && brief.focus.length > 0 && (
            <Card label="Focus" aside={`${doneCount} of ${brief.focus.length} done`} className="order-1 lg:order-none">
              <FocusList brief={brief} onToggle={(title, done) => toggleFocus(today, title, done)} />
            </Card>
          )}
          {brief && brief.body && (
            <Card label="Brief" className="order-1 lg:order-none"><BriefBody text={brief.body} /></Card>
          )}
          <Card label="Perritt check" className="order-3 lg:order-none">
            {chips.length === 0 ? (
              <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground"><Check size={14} className="text-success" /> All caught up</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {chips.map(c => (
                  <button key={c.key} onClick={() => onOpen(c.target)} data-testid={`check-${c.key}`}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-[13px] text-foreground active:scale-95 transition-transform hover:bg-muted/50">
                    {c.label}<ChevronRight size={13} className="text-muted-foreground" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}
          </Card>
          <Card label="From Claude" className="order-4 lg:order-none">
            {fromClaude.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing open from Claude.</p>
            ) : (
              <ul className="space-y-3">
                {fromClaude.map(i => (
                  <li key={i.id} className="flex items-start gap-3">
                    <Tick on={i.completed} label={i.completed ? `Uncheck ${i.text}` : `Check off ${i.text}`} onClick={() => todo.toggle(i)} />
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[15px] leading-snug break-words ${i.completed ? 'line-through text-muted-foreground/70' : 'text-foreground'}`}>{i.text}</span>
                      <span className={`block text-[13px] ${!i.completed && i.due_date && i.due_date < today ? 'text-destructive' : 'text-muted-foreground'}`}>{dueLabel(i)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {(brief?.news.length || past.length > 0) ? (
          <div className="contents lg:flex lg:flex-1 lg:min-w-0 lg:flex-col lg:gap-4">
            {brief && brief.news.length > 0 && (
              <Card label="News" className="order-2 lg:order-none"><NewsList brief={brief} /></Card>
            )}
            {past.length > 0 && (
              <Card label="Past days" className="order-5 lg:order-none">
                <ul className="divide-y divide-border/70">
                  {past.map(b => (
                    <li key={b.id}>
                      <button onClick={() => setPastDay(b)} className="w-full flex items-center gap-3 py-2.5 text-left">
                        <span className="min-w-0 flex-1">
                          <span className="block text-[11px] text-muted-foreground">{fmtDay(b.brief_date)}</span>
                          <span className="block text-sm font-medium text-foreground break-words">{b.title}</span>
                        </span>
                        {b.focus.length > 0 && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{focusDoneCount(b)}/{b.focus.length} done</span>}
                        <ChevronRight size={16} className="shrink-0 text-muted-foreground" />
                      </button>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        ) : null}
      </div>

      <Sheet open={!!pastDay} onOpenChange={o => { if (!o) setPastDay(null); }}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl">
          {pastDay && (
            <div className="mx-auto max-w-2xl">
              <SheetHeader>
                <p className="text-left text-xs text-muted-foreground">{fmtDay(pastDay.brief_date)}</p>
                <SheetTitle className="font-display text-left break-words">{pastDay.title}</SheetTitle>
              </SheetHeader>
              {pastDay.summary && <p className="mt-2 text-sm text-foreground/90 break-words">{pastDay.summary}</p>}
              {pastDay.focus.length > 0 && (
                <div className="mt-4">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Focus</h3>
                  <FocusList brief={pastDay} />
                </div>
              )}
              {pastDay.news.length > 0 && (
                <div className="mt-5">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">News</h3>
                  <NewsList brief={pastDay} />
                </div>
              )}
              {pastDay.body && <div className="mt-4"><BriefBody text={pastDay.body} /></div>}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
