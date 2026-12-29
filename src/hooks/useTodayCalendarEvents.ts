import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { readSnapshot, trackRefresh, writeSnapshot } from '@/lib/snapshot';
import type { CalEv } from '@/components/home/CalendarMonthDialog';

export type TodayCalendarState = { events: CalEv[]; calendars: number; today: string; errors: string[] };

/**
 * Today's calendar, seeded from Home's last-known events and refreshed in the background.
 * Its one-day snapshot is separate so it never replaces Home's seven-day snapshot.
 */
export function useTodayCalendarEvents(today: string, enabled: boolean, calendarSignature: string) {
  const { user } = useAuth();
  const [seed] = useState(() => {
    const own = readSnapshot<TodayCalendarState>(user?.id, 'today-calendar-events');
    const home = readSnapshot<TodayCalendarState>(user?.id, 'calendar-events');
    const state = own?.today === today ? own : home?.today === today ? home : null;
    return state && Array.isArray(state.events) ? state : null;
  });
  const [state, setState] = useState<TodayCalendarState | null>(seed);
  const [loading, setLoading] = useState(!seed);
  const [failed, setFailed] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const bump = () => setRefreshKey(k => k + 1);
    window.addEventListener('keeper-calendar-refresh', bump);
    return () => window.removeEventListener('keeper-calendar-refresh', bump);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    setFailed(false);
    const hadState = stateRef.current !== null;
    trackRefresh(supabase.functions.invoke('calendar-events', { body: { from: today, to: today } })).then(({ data, error }) => {
      if (!alive) return;
      setLoading(false);
      if (error || !data) {
        // Keep last-known events on screen when a quiet refresh fails.
        if (!hadState) setFailed(true);
        return;
      }
      const raw = data as Partial<TodayCalendarState>;
      const next: TodayCalendarState = {
        events: Array.isArray(raw.events) ? raw.events : [],
        calendars: Number(raw.calendars) || 0,
        today: typeof raw.today === 'string' ? raw.today : today,
        errors: Array.isArray(raw.errors) ? raw.errors : [],
      };
      setState(next);
      writeSnapshot(user?.id, 'today-calendar-events', next);
    });
    return () => { alive = false; };
  }, [today, enabled, calendarSignature, refreshKey, user?.id]);

  return { state, loading, failed };
}
