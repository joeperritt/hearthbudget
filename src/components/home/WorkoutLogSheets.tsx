import { useEffect, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { HabitDef, HabitLog, WORKOUT_TYPES, WorkoutEntry, WorkoutType, groupWorkoutsByWeek } from '@/lib/habits';
import { cn } from '@/lib/utils';

const fmt = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

/** Pick a type and a date. Adds one workout, or edits the one passed in. */
export function WorkoutEntrySheet({ open, habit, entry, today, onClose, onSave }: {
  open: boolean; habit: HabitDef | null; entry?: WorkoutEntry; today: string;
  onClose: () => void; onSave: (type: WorkoutType, date: string, note: string) => Promise<boolean>;
}) {
  const [type, setType] = useState<WorkoutType | null>(null);
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setType(entry?.workout_type ?? null); setDate(entry?.entry_date ?? today); setNote(entry?.note ?? ''); } }, [open, entry, today]);
  const min = habit?.start_date;
  const valid = !!type && !!date && date <= today && (!min || date >= min);
  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try { if (await onSave(type!, date, note)) onClose(); } finally { setBusy(false); }
  };
  return (
    <Sheet open={open} onOpenChange={o => { if (!o && !busy) onClose(); }}>
      <SheetContent side="bottom" aria-describedby={undefined} className="rounded-t-2xl lg:max-w-md lg:mx-auto">
        <SheetHeader><SheetTitle className="font-display text-left">{entry ? 'Edit workout' : 'Log a workout'}</SheetTitle></SheetHeader>
        <form className="mt-4 space-y-4" onSubmit={e => { e.preventDefault(); void submit(); }}>
          <div className="space-y-1.5">
            <Label id="workout-type-label">Type</Label>
            <div role="radiogroup" aria-labelledby="workout-type-label" className="flex flex-wrap gap-2">
              {WORKOUT_TYPES.map(t => (
                <button key={t.id} type="button" role="radio" aria-checked={type === t.id} onClick={() => setType(t.id)}
                  className={cn('rounded-full border px-3.5 py-2 text-sm transition-colors', type === t.id ? 'bg-accent border-accent text-accent-foreground font-medium' : 'border-border bg-muted/50 text-foreground active:bg-muted')}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          {type === 'other' && (
            <div className="space-y-1.5">
              <Label htmlFor="workout-note">Note (optional)</Label>
              <Input id="workout-note" value={note} onChange={e => setNote(e.target.value)} maxLength={80} autoComplete="off" placeholder="e.g. pickleball" className="h-11 text-base" />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="workout-date">Date</Label>
            <Input id="workout-date" type="date" value={date} min={min} max={today} onChange={e => setDate(e.target.value)} required className="h-11 text-base" />
          </div>
          <Button type="submit" className="w-full h-12" disabled={!valid || busy}>{entry ? 'Save changes' : 'Save'}</Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

/** Every workout for the goal, grouped by week, newest first. Earlier plain counts show as "Workout" and can't be changed. */
export function WorkoutHistorySheet({ habit, workouts, plainLogs, onClose, onEdit, onDelete }: {
  habit: HabitDef | null; workouts: WorkoutEntry[]; plainLogs: HabitLog[]; onClose: () => void;
  onEdit: (e: WorkoutEntry) => void; onDelete: (id: string) => Promise<boolean>;
}) {
  const [confirm, setConfirm] = useState<string | null>(null);
  useEffect(() => { if (!habit) setConfirm(null); }, [habit]);
  const groups = habit ? groupWorkoutsByWeek(workouts, plainLogs, habit.id) : [];
  return (
    <Sheet open={!!habit} onOpenChange={o => { if (!o) onClose(); }}>
      <SheetContent side="bottom" aria-describedby={undefined} className="rounded-t-2xl lg:max-w-md lg:mx-auto max-h-[80vh] overflow-y-auto">
        <SheetHeader><SheetTitle className="font-display text-left">{habit?.name} log</SheetTitle></SheetHeader>
        {groups.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No workouts yet.</p> : groups.map(g => (
          <section key={g.week} aria-label={g.label} className="mt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {g.label} · {g.items.length}{g.lifts > 0 && ` · ${g.lifts} ${g.lifts === 1 ? 'lift' : 'lifts'}`}
            </p>
            <ul className="divide-y divide-border">
              {g.items.map(it => (
                <li key={it.id} className="flex items-center gap-2 py-2 min-h-[52px]">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground break-words">{it.label}{it.note && <span className="text-muted-foreground"> · {it.note}</span>}</p>
                    <p className="text-xs text-muted-foreground">{fmt(it.entry_date)}</p>
                  </div>
                  {!it.entry ? null : confirm === it.id ? (
                    <>
                      <Button size="sm" variant="destructive" onClick={() => { setConfirm(null); void onDelete(it.id); }}>Delete</Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
                    </>
                  ) : (
                    <>
                      <button aria-label={`Edit ${it.label} ${fmt(it.entry_date)}`} onClick={() => onEdit(it.entry!)} className="p-2 text-muted-foreground active:text-foreground"><Pencil size={16} /></button>
                      <button aria-label={`Delete ${it.label} ${fmt(it.entry_date)}`} onClick={() => setConfirm(it.id)} className="p-2 text-muted-foreground active:text-destructive"><Trash2 size={16} /></button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </SheetContent>
    </Sheet>
  );
}
