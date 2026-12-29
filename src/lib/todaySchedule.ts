import type { CalEv } from '@/components/home/CalendarMonthDialog';

/** Wall-clock time in the household's Eastern time zone, matching calendar-events. */
export function localDateTime(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`;
}

/** Does the event cover this day? All-day end dates are exclusive, as on Home. */
export function eventOnDay(e: CalEv, day: string) {
  const start = e.start.slice(0, 10);
  if (start > day) return false;
  if (!e.end) return start === day;
  const end = e.end.slice(0, 10);
  return e.allDay ? end > day || start === day : end >= day;
}

/** All-day events stay current for the whole day; timed events are past once they end. */
export function eventIsPast(e: CalEv, nowLocal: string) {
  return !e.allDay && (e.end ?? e.start) <= nowLocal;
}

export function scheduleForDay(events: CalEv[], day: string, nowLocal: string) {
  const todays = events.filter(e => eventOnDay(e, day));
  const allDay = todays.filter(e => e.allDay).sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
  const timed = todays.filter(e => !e.allDay).sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
  return {
    allDay,
    past: timed.filter(e => eventIsPast(e, nowLocal)),
    upcoming: timed.filter(e => !eventIsPast(e, nowLocal)),
  };
}
