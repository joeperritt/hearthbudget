import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { ChevronDown, Sunrise } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useAuth } from '@/hooks/useAuth';
import { MorningBrief, useMorningBriefs } from '@/hooks/useMorningBriefs';
import { nyToday } from '@/lib/habits';
import { onBriefLink, takeBriefLink } from '@/lib/briefLink';
import { readSnapshot, writeSnapshot } from '@/lib/snapshot';

const fmtDay = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });

function BriefBody({ text }: { text: string }) {
  return (
    <div className="text-sm text-foreground break-words [&_p]:my-1.5 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5 [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_h1]:mt-2 [&_h2]:mt-2 [&_h3]:mt-2 [&_a]:underline">
      <ReactMarkdown>{text}</ReactMarkdown>
    </div>
  );
}

/** Today's morning brief at the top of Home. Shows nothing when there is no brief for today. */
export function MorningBriefCard({ today = nyToday() }: { today?: string }) {
  const { user } = useAuth();
  const { briefs } = useMorningBriefs();
  const brief = briefs.find(b => b.brief_date === today);
  // Collapsing is remembered for the day on this device.
  const [open, setOpen] = useState(() => readSnapshot<string>(user?.id, 'brief-collapsed') !== today);
  const [past, setPast] = useState(false);
  const ref = useRef<HTMLElement>(null);

  const toggle = () => setOpen(o => { writeSnapshot(user?.id, 'brief-collapsed', o ? today : ''); return !o; });

  // A tapped morning push opens the card and brings it into view.
  const [linkTick, setLinkTick] = useState(0);
  useEffect(() => onBriefLink(() => setLinkTick(t => t + 1)), []);
  useEffect(() => {
    if (!brief || !takeBriefLink()) return;
    setOpen(true);
    ref.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }, [brief, linkTick]);

  if (!brief) return null;
  const older = briefs.filter(b => b.brief_date !== today);

  return (
    <section ref={ref} aria-label="Morning brief" className="bg-card rounded-2xl border border-border shadow-sm p-4 shrink-0">
      <button onClick={toggle} aria-expanded={open} className="w-full flex items-center gap-2 text-left">
        <Sunrise size={16} className="text-accent shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Morning brief</span>
          <span className="block font-display text-base font-semibold text-foreground break-words">{brief.title}</span>
        </span>
        <ChevronDown size={18} className={`text-muted-foreground shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="mt-2">
          <div className="lg:max-h-56 lg:overflow-y-auto lg:pr-1"><BriefBody text={brief.body} /></div>
          {older.length > 0 && (
            <button onClick={() => setPast(true)} className="mt-2 text-xs text-accent underline-offset-2 hover:underline">See past briefs</button>
          )}
        </div>
      )}
      <Sheet open={past} onOpenChange={setPast}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl">
          <SheetHeader><SheetTitle className="font-display text-left">Past briefs</SheetTitle></SheetHeader>
          <PastBriefs briefs={older} />
        </SheetContent>
      </Sheet>
    </section>
  );
}

function PastBriefs({ briefs }: { briefs: MorningBrief[] }) {
  const [openId, setOpenId] = useState<string | null>(briefs[0]?.id ?? null);
  return (
    <ul className="mt-3 divide-y divide-border">
      {briefs.map(b => (
        <li key={b.id} className="py-3">
          <button onClick={() => setOpenId(id => (id === b.id ? null : b.id))} aria-expanded={openId === b.id} className="w-full text-left">
            <span className="block text-[11px] text-muted-foreground">{fmtDay(b.brief_date)}</span>
            <span className="block text-sm font-semibold text-foreground break-words">{b.title}</span>
          </button>
          {openId === b.id && <div className="mt-1"><BriefBody text={b.body} /></div>}
        </li>
      ))}
    </ul>
  );
}
