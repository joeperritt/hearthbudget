import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { HabitDef, HabitLog, NoteEntry, WorkoutEntry, WorkoutType, notesAsLogs, workoutsAsLogs } from '@/lib/habits';
import { readSnapshot, trackRefresh, writeSnapshot } from '@/lib/snapshot';
import { blockIfPreview } from '@/lib/preview';

type Snap = { habits: HabitDef[]; logs: HabitLog[]; notes?: NoteEntry[]; workouts?: WorkoutEntry[] };
const db = supabase as any;

/** The signed-in user's habits and logs. Taps save straight to the database. */
export function useDailyGoals() {
  const { user } = useAuth();
  const uid = user?.id;
  const seed = useRef(readSnapshot<Snap>(uid, 'daily-goals'));
  const [habits, setHabits] = useState<HabitDef[]>(seed.current?.habits ?? []);
  const [dayLogs, setLogs] = useState<HabitLog[]>(seed.current?.logs ?? []);
  const [notes, setNotes] = useState<NoteEntry[]>(seed.current?.notes ?? []);
  const [workouts, setWorkouts] = useState<WorkoutEntry[]>(seed.current?.workouts ?? []);
  // Note and workout entries count like any other log, so weekly, monthly and average math stays in one place.
  const logs = useMemo(() => [...dayLogs, ...notesAsLogs(notes), ...workoutsAsLogs(workouts)], [dayLogs, notes, workouts]);
  const [loading, setLoading] = useState(!seed.current);

  const load = useCallback(async () => {
    if (!uid) return;
    const [h, l, n, w] = await Promise.all([
      db.from('habit_definitions').select('id,user_id,name,kind,target,sub_target,period,section,sort_order,active,start_date').eq('user_id', uid).eq('active', true).order('sort_order'),
      db.from('habit_logs').select('habit_id,log_date,value').eq('user_id', uid),
      db.from('habit_note_entries').select('id,habit_id,entry_date,recipient').eq('user_id', uid).order('entry_date', { ascending: false }).order('id'),
      db.from('habit_workout_entries').select('id,habit_id,entry_date,workout_type,note').eq('user_id', uid).order('entry_date', { ascending: false }).order('id'),
    ]);
    if (h.error || l.error || n.error || w.error) { setLoading(false); return; }
    setHabits(h.data); setLogs(l.data); setNotes(n.data); setWorkouts(w.data); setLoading(false);
    writeSnapshot(uid, 'daily-goals', { habits: h.data, logs: l.data, notes: n.data, workouts: w.data });
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    if (seed.current) trackRefresh(load()); else load();
    const onResume = () => { trackRefresh(load()); };
    window.addEventListener('perritt-resume', onResume);
    return () => window.removeEventListener('perritt-resume', onResume);
  }, [uid, load]);

  const setValue = async (habitId: string, date: string, value: number) => {
    if (!uid || blockIfPreview()) return;
    const v = Math.max(0, Math.round(value));
    setLogs(prev => [...prev.filter(x => !(x.habit_id === habitId && x.log_date === date)), ...(v > 0 ? [{ habit_id: habitId, log_date: date, value: v }] : [])]);
    const res = v > 0
      ? await db.from('habit_logs').upsert({ user_id: uid, habit_id: habitId, log_date: date, value: v }, { onConflict: 'user_id,habit_id,log_date' })
      : await db.from('habit_logs').delete().eq('user_id', uid).eq('habit_id', habitId).eq('log_date', date);
    if (res.error) toast.error("Couldn't save that. Please try again.");
    load();
  };

  /** Adds (no id) or changes (id) one note entry. Returns true when saved. */
  const saveNote = async (habitId: string, recipient: string, date: string, id?: string) => {
    const name = recipient.trim();
    if (!uid || !name || blockIfPreview()) return false;
    const res = id
      ? await db.from('habit_note_entries').update({ recipient: name, entry_date: date }).eq('id', id).eq('user_id', uid)
      : await db.from('habit_note_entries').insert({ user_id: uid, habit_id: habitId, recipient: name, entry_date: date });
    if (res.error) { toast.error("Couldn't save that. Please try again."); return false; }
    await load();
    return true;
  };
  const deleteNote = async (id: string) => {
    if (!uid || blockIfPreview()) return false;
    setNotes(prev => prev.filter(x => x.id !== id));
    const res = await db.from('habit_note_entries').delete().eq('id', id).eq('user_id', uid);
    if (res.error) toast.error("Couldn't delete that. Please try again.");
    await load();
    return !res.error;
  };

  /** Adds (no id) or changes (id) one workout entry. Returns true when saved. */
  const saveWorkout = async (habitId: string, type: WorkoutType, date: string, note: string, id?: string) => {
    if (!uid || blockIfPreview()) return false;
    const row = { workout_type: type, entry_date: date, note: type === 'other' ? note.trim() || null : null };
    const res = id
      ? await db.from('habit_workout_entries').update(row).eq('id', id).eq('user_id', uid)
      : await db.from('habit_workout_entries').insert({ user_id: uid, habit_id: habitId, ...row });
    if (res.error) { toast.error("Couldn't save that. Please try again."); return false; }
    await load();
    return true;
  };
  const deleteWorkout = async (id: string) => {
    if (!uid || blockIfPreview()) return false;
    setWorkouts(prev => prev.filter(x => x.id !== id));
    const res = await db.from('habit_workout_entries').delete().eq('id', id).eq('user_id', uid);
    if (res.error) toast.error("Couldn't delete that. Please try again.");
    await load();
    return !res.error;
  };

  /** `logs` is everything counted; `dayLogs` is only the plain check-offs and counts (no note or workout entries). */
  return { habits, logs, dayLogs, notes, workouts, loading, setValue, saveNote, deleteNote, saveWorkout, deleteWorkout };
}
