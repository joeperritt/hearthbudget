import { ChevronRight, Sun } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useMorningBriefs } from '@/hooks/useMorningBriefs';
import { nyToday } from '@/lib/habits';
import { todayLine } from '@/lib/brief';
import { showsToday } from '@/lib/todayCheck';

/** Home's one-line pointer to the Today tab. Shows nothing when there is no brief for today. */
export function TodayLine({ onOpen, today = nyToday() }: { onOpen: () => void; today?: string }) {
  const auth = useAuth();
  const { briefs } = useMorningBriefs();
  const brief = briefs.find(b => b.brief_date === today);
  if (!brief || !showsToday(auth)) return null;
  return (
    <button onClick={onOpen} className="w-full flex items-center gap-2 rounded-full border border-border bg-card px-4 h-10 text-left text-sm text-foreground shadow-sm active:scale-[0.99] transition-transform">
      <Sun size={16} className="text-accent shrink-0" />
      <span className="flex-1 min-w-0 truncate"><span className="font-semibold">Today:</span> {todayLine(brief)}</span>
      <ChevronRight size={16} className="text-muted-foreground shrink-0" />
    </button>
  );
}
