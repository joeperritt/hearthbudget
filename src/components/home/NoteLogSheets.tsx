import { useEffect, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { HabitDef, NoteEntry, groupNotesByMonth, nameSuggestions } from '@/lib/habits';

const fmt = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

/** "Who did you write to?" Adds one entry, or edits the one passed in. */
export function NoteEntrySheet({ open, habit, entry, notes, today, onClose, onSave }: {
  open: boolean; habit: HabitDef | null; entry?: NoteEntry; notes: NoteEntry[]; today: string;
  onClose: () => void; onSave: (name: string, date: string) => Promise<boolean>;
}) {
  const [name, setName] = useState('');
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setName(entry?.recipient ?? ''); setDate(entry?.entry_date ?? today); } }, [open, entry, today]);
  const suggestions = nameSuggestions(notes).filter(n => n.toLowerCase() !== name.trim().toLowerCase());
  const min = habit?.start_date;
  const valid = !!name.trim() && !!date && date <= today && (!min || date >= min);
  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try { if (await onSave(name, date)) onClose(); } finally { setBusy(false); }
  };
  return (
    <Sheet open={open} onOpenChange={o => { if (!o && !busy) onClose(); }}>
      <SheetContent side="bottom" aria-describedby={undefined} className="rounded-t-2xl lg:max-w-md lg:mx-auto">
        <SheetHeader><SheetTitle className="font-display text-left">{habit?.name}</SheetTitle></SheetHeader>
        <form className="mt-4 space-y-4" onSubmit={e => { e.preventDefault(); void submit(); }}>
          <div className="space-y-1.5">
            <Label htmlFor="note-recipient">Who did you write to?</Label>
            <Input id="note-recipient" value={name} onChange={e => setName(e.target.value)} maxLength={80} required autoComplete="off" autoCapitalize="words" placeholder="Name" className="h-11 text-base" />
            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1" aria-label="Names used before">
                {suggestions.map(s => (
                  <button key={s} type="button" onClick={() => setName(s)} className="rounded-full border border-border bg-muted/50 px-3 py-1 text-[13px] text-foreground active:bg-muted">{s}</button>
                ))}
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="note-date">Date</Label>
            <Input id="note-date" type="date" value={date} min={min} max={today} onChange={e => setDate(e.target.value)} required className="h-11 text-base" />
          </div>
          <Button type="submit" className="w-full h-12" disabled={!valid || busy}>{entry ? 'Save changes' : 'Save'}</Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

/** Every entry for the goal, grouped by month, newest first. */
export function NoteHistorySheet({ habit, notes, onClose, onEdit, onDelete }: {
  habit: HabitDef | null; notes: NoteEntry[]; onClose: () => void;
  onEdit: (e: NoteEntry) => void; onDelete: (id: string) => Promise<boolean>;
}) {
  const [confirm, setConfirm] = useState<string | null>(null);
  useEffect(() => { if (!habit) setConfirm(null); }, [habit]);
  const groups = habit ? groupNotesByMonth(notes, habit.id) : [];
  return (
    <Sheet open={!!habit} onOpenChange={o => { if (!o) onClose(); }}>
      <SheetContent side="bottom" aria-describedby={undefined} className="rounded-t-2xl lg:max-w-md lg:mx-auto max-h-[80vh] overflow-y-auto">
        <SheetHeader><SheetTitle className="font-display text-left">{habit?.name} history</SheetTitle></SheetHeader>
        {groups.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No notes yet.</p> : groups.map(g => (
          <section key={g.month} aria-label={g.label} className="mt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{g.label} · {g.entries.length}</p>
            <ul className="divide-y divide-border">
              {g.entries.map(e => (
                <li key={e.id} className="flex items-center gap-2 py-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-foreground break-words">{e.recipient}</p>
                    <p className="text-xs text-muted-foreground">{fmt(e.entry_date)}</p>
                  </div>
                  {confirm === e.id ? (
                    <>
                      <Button size="sm" variant="destructive" onClick={() => { setConfirm(null); void onDelete(e.id); }}>Delete</Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button>
                    </>
                  ) : (
                    <>
                      <button aria-label={`Edit ${e.recipient}`} onClick={() => onEdit(e)} className="p-2 text-muted-foreground active:text-foreground"><Pencil size={16} /></button>
                      <button aria-label={`Delete ${e.recipient}`} onClick={() => setConfirm(e.id)} className="p-2 text-muted-foreground active:text-destructive"><Trash2 size={16} /></button>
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
