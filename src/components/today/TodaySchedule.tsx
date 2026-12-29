import { useEffect, useState } from 'react';
import { useHomeCalendars } from '@/hooks/useHomeCalendars';
import { useTodayCalendarEvents } from '@/hooks/useTodayCalendarEvents';
import { calendarColor } from '@/lib/homeCalendars';
import { localDateTime, scheduleForDay } from '@/lib/todaySchedule';
import { EventDetailsDialog } from '@/components/home/EventDetails';
import { timeText, type CalEv } from '@/components/home/CalendarMonthDialog';
import { WidgetSkeleton } from '@/components/home/WidgetSkeleton';
import { TodayCard } from './TodayCard';

/** Today's visible calendars, including read-only calendars, with Home's details sheet. */
export function TodaySchedule({ today, now }: { today: string; now?: Date }) {
  const { calendars, loading: calendarsLoading, failed: preferencesFailed, isVisible } = useHomeCalendars();
  const signature = JSON.stringify(calendars);
  const { state, loading, failed } = useTodayCalendarEvents(today, !calendarsLoading, signature);
  const [detail, setDetail] = useState<CalEv | null>(null);
  const [clock, setClock] = useState(() => now ?? new Date());

  useEffect(() => {
    if (now) { setClock(now); return; }
    const timer = window.setInterval(() => setClock(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, [now]);

  const visibleIds = new Set(calendars.filter(isVisible).map(c => c.id));
  const events = (state?.events ?? []).filter(e => visibleIds.has(e.calendarId));
  const { allDay, past, upcoming } = scheduleForDay(events, today, localDateTime(clock));
  const hasEvents = allDay.length + past.length + upcoming.length > 0;

  const eventRow = (e: CalEv, muted = false, key = '') => (
    <li key={key || `${e.calendarId}:${e.start}:${e.title}`}>
      <button type="button" onClick={() => setDetail(e)}
        className={`flex w-full items-start gap-3 rounded-lg px-1 -mx-1 py-1.5 text-left hover:bg-muted/50 ${muted ? 'opacity-60' : ''}`}>
        <span className="w-14 shrink-0 pt-0.5 text-xs text-muted-foreground">{timeText(e)}</span>
        <span className="min-w-0 flex-1">
          <span className="inline-flex items-baseline gap-1.5">
            <span title={e.calendar} aria-label={`${e.calendar} calendar`} className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: calendarColor(e.calendarId, calendars) }} />
            <span className={`break-words text-sm ${muted ? 'text-muted-foreground' : 'text-foreground'}`}>{e.title}</span>
          </span>
        </span>
      </button>
    </li>
  );

  return (
    <>
      <TodayCard label="Schedule">
        {!state && (loading || calendarsLoading) ? <WidgetSkeleton rows={2} /> : !state && (failed || preferencesFailed) ? (
          <p className="text-sm text-muted-foreground">Couldn't load the calendar right now.</p>
        ) : !hasEvents ? (
          <p className="text-sm text-muted-foreground">Nothing on the calendar today.</p>
        ) : (
          <div className="space-y-1">
            {allDay.length > 0 && <ul className="space-y-1">{allDay.map(e => eventRow(e))}</ul>}
            {past.length > 0 && <ul className="space-y-1">{past.map(e => eventRow(e, true))}</ul>}
            {past.length > 0 && upcoming.length > 0 && (
              <div role="separator" aria-label="Now" data-testid="now-marker" className="flex items-center gap-2 py-1">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-accent">Now</span>
                <span className="h-px flex-1 bg-accent/50" />
              </div>
            )}
            {upcoming.length > 0 && <ul className="space-y-1">{upcoming.map(e => eventRow(e))}</ul>}
          </div>
        )}
        {state?.errors?.length ? <p className="mt-3 text-[11px] text-destructive">Couldn't load: {state.errors.join(', ')}</p> : null}
      </TodayCard>
      <EventDetailsDialog event={detail} calendars={calendars} onClose={() => setDetail(null)} />
    </>
  );
}
