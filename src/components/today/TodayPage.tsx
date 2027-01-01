import { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Check, ChevronRight, ExternalLink, Sun } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useMorningBriefs } from '@/hooks/useMorningBriefs';
import { useDailyGoals } from '@/hooks/useDailyGoals';
import { nyToday } from '@/lib/habits';
import { MorningBrief, NEWS_SHOWN, fmtPosted, focusDoneAt, focusDoneCount, groupNews, isStructured, safeUrl } from '@/lib/brief';
import { CheckTarget, buildCheckChips } from '@/lib/todayCheck';
import { TodayCard } from './TodayCard';
import { TodaySchedule } from './TodaySchedule';
import { TodayTodos } from './TodayTodos';

const fmtDay = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });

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

function PastFocusList({ brief }: { brief: MorningBrief }) {
  return (
    <ul className="list-disc space-y-2 pl-5">
      {brief.focus.map((f, i) => (
        <li key={`${i}:${f.title}`} className="pl-1 text-[15px] leading-snug text-foreground break-words">
          {f.title}
          {f.note && <span className="mt-0.5 block text-[13px] text-muted-foreground break-words">{f.note}</span>}
        </li>
      ))}
    </ul>
  );
}

/** News grouped by category. With `limit`, the rest waits behind "More news (N)" and opens in place. */
function NewsList({ brief, limit }: { brief: MorningBrief; limit?: number }) {
  const [open, setOpen] = useState(false);
  const all = useMemo(() => groupNews(brief.news), [brief.news]);
  const shown = limit && !open ? all.slice(0, limit) : all;
  const more = all.length - shown.length;
  return (
    <>
    <ul className="divide-y divide-border/70">
      {shown.map((n, i) => {
        const href = safeUrl(n.url);
        const label = n.category && n.category.toLowerCase() !== (shown[i - 1]?.category ?? '').toLowerCase() ? n.category : null;
        const inner = (
          <>
            {label && <span data-testid="news-category" className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-accent">{label}</span>}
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
    {more > 0 && (
      <button onClick={() => setOpen(true)} className="mt-3 inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-[13px] text-foreground hover:bg-muted/50 active:scale-95 transition-transform">
        More news ({more})<ChevronRight size={13} className="text-muted-foreground" aria-hidden="true" />
      </button>
    )}
    </>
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
  /** Optional clock for deterministic checks; the screen normally uses the real time. */
  now?: Date;
}

/** Joe's Today tab: brief, schedule, due to dos, news and a compact live app check. */
export function TodayPage({ unassignedCount, overBuckets, onOpen, today = nyToday(), now }: TodayPageProps) {
  const { briefs, toggleFocus } = useMorningBriefs();
  const { habits, logs, workouts } = useDailyGoals();
  const [pastDay, setPastDay] = useState<MorningBrief | null>(null);
  const [fullOpen, setFullOpen] = useState(false);

  const brief = briefs.find(b => b.brief_date === today);
  const past = briefs.filter(b => b.brief_date < today);
  const chips = useMemo(
    () => buildCheckChips({ habits, logs, workouts, today, overBuckets, unassigned: unassignedCount }),
    [habits, logs, workouts, today, overBuckets, unassignedCount],
  );
  const goalChip = chips.find(c => c.target === 'goals');
  const goalSuffix = goalChip?.label.match(/ \+\d+$/)?.[0] ?? '';
  const goalText = goalChip && goalSuffix ? goalChip.label.slice(0, -goalSuffix.length) : goalChip?.label;
  const otherChips = chips.filter(c => c.target !== 'goals');
  const posted = brief ? fmtPosted(brief.posted_at) : null;
  const doneCount = brief ? focusDoneCount(brief) : 0;
  // Focus or news carry the day; the long text then waits behind "Full brief". A text-only brief shows as before.
  const structured = !!brief && isStructured(brief);

  return (
    <div className="max-w-lg lg:max-w-3xl mx-auto px-6 pt-6 safe-top pb-16 lg:pb-0">
      <header>
        <p className="text-xs text-muted-foreground">{fmtDay(today)}</p>
        <h1 className="mt-1 font-display text-2xl lg:text-3xl font-semibold text-foreground break-words">{brief?.title || 'Today'}</h1>
        {posted && <p className="mt-1 text-xs text-muted-foreground">Updated {posted}</p>}
        {brief?.summary && <p className="mt-2 text-[15px] leading-relaxed text-foreground/90 break-words">{brief.summary}</p>}
      </header>

      <div className="mt-4 flex flex-col gap-4">
        {!brief && (
          <section aria-label="No brief yet" className="bg-card rounded-2xl shadow-sm border border-border/60 p-5 flex items-center gap-3">
            <Sun size={20} className="text-accent shrink-0" />
            <p className="text-sm text-muted-foreground">Your brief usually arrives around 5:30 AM.</p>
          </section>
        )}
        {brief && brief.focus.length > 0 && (
          <TodayCard label="Focus" aside={`${doneCount} of ${brief.focus.length} done`}>
            <FocusList brief={brief} onToggle={(title, done) => toggleFocus(today, title, done)} />
          </TodayCard>
        )}
        {brief && brief.body && !structured && (
          <TodayCard label="Brief"><BriefBody text={brief.body} /></TodayCard>
        )}

        <TodaySchedule today={today} now={now} />
        <TodayTodos today={today} />

        {brief && brief.news.length > 0 && (
          <TodayCard label="News"><NewsList key={brief.id} brief={brief} limit={NEWS_SHOWN} /></TodayCard>
        )}

        <TodayCard label="Perritt check">
          {chips.length === 0 ? (
            <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground"><Check size={14} className="text-success" /> All caught up</p>
          ) : (
            <div className="space-y-2">
              {goalChip && (
                <button aria-label={goalChip.label} onClick={() => onOpen(goalChip.target)} data-testid={`check-${goalChip.key}`}
                  className="flex w-full items-center gap-2 rounded-full border border-border bg-background px-3 py-1.5 text-[13px] text-foreground active:scale-[0.99] transition-transform hover:bg-muted/50">
                  <span className="min-w-0 flex-1 truncate text-left">{goalText}</span>
                  {goalSuffix && <span className="shrink-0 text-muted-foreground">{goalSuffix.trim()}</span>}
                  <ChevronRight size={13} className="shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              )}
              {otherChips.length > 0 && (
                <div className="flex flex-nowrap gap-2">
                  {otherChips.map(c => (
                    <button key={c.key} onClick={() => onOpen(c.target)} data-testid={`check-${c.key}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-[13px] text-foreground active:scale-95 transition-transform hover:bg-muted/50">
                      {c.label}<ChevronRight size={13} className="text-muted-foreground" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </TodayCard>

        {brief && brief.body && structured && (
          <button onClick={() => setFullOpen(true)} className="self-start inline-flex items-center gap-1 px-1 text-[13px] text-muted-foreground hover:text-foreground">
            Full brief<ChevronRight size={13} aria-hidden="true" />
          </button>
        )}

        {past.length > 0 && (
          <TodayCard label="Past days">
            <ul className="divide-y divide-border/70">
              {past.map(b => (
                <li key={b.id}>
                  <button onClick={() => setPastDay(b)} className="w-full flex items-center gap-3 py-2.5 text-left">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] text-muted-foreground">{fmtDay(b.brief_date)}</span>
                      <span className="block text-sm font-medium text-foreground break-words">{b.title}</span>
                    </span>
                    <ChevronRight size={16} className="shrink-0 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ul>
          </TodayCard>
        )}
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
                  <PastFocusList brief={pastDay} />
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

      <Sheet open={fullOpen && !!brief} onOpenChange={setFullOpen}>
        <SheetContent side="bottom" aria-describedby={undefined} className="max-h-[85dvh] overflow-y-auto rounded-t-2xl">
          {brief && (
            <div className="mx-auto max-w-2xl">
              <SheetHeader>
                <p className="text-left text-xs text-muted-foreground">Full brief · {fmtDay(brief.brief_date)}</p>
                <SheetTitle className="font-display text-left break-words">{brief.title}</SheetTitle>
              </SheetHeader>
              <div className="mt-3"><BriefBody text={brief.body} /></div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
