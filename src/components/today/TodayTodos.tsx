import { useState } from 'react';
import { HomeDataProvider, useHomeData } from '@/components/home/HomeDataContext';
import { ListItemEditSheet } from '@/components/home/ListItemEditSheet';
import { ListRow } from '@/components/home/ListRow';
import { WidgetSkeleton } from '@/components/home/WidgetSkeleton';
import type { HomeListItem } from '@/hooks/useHomeList';
import { useAuth } from '@/hooks/useAuth';
import { TodayCard } from './TodayCard';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

const fmtShort = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
function fmtTime(t: string | null) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h >= 12 ? 'pm' : 'am'}`;
}
const byDue = (a: HomeListItem, b: HomeListItem) => ((a.due_date ?? '') + (a.due_time ?? '99')).localeCompare((b.due_date ?? '') + (b.due_time ?? '99'));

function TodayTodosInner({ today }: { today: string }) {
  const { user } = useAuth();
  const { todo: { items, loading, update, toggle, remove, skipOccurrence }, owners: { owners, ownerOf }, reminders: { reminders, hasReminder, save: saveReminder } } = useHomeData();
  const [editing, setEditing] = useState<HomeListItem | null>(null);
  const [deleting, setDeleting] = useState<HomeListItem | null>(null);

  const requestDelete = (item: HomeListItem) => {
    if (item.recurrence && !item.completed) setDeleting(item);
    else { remove(item.id); setEditing(null); }
  };

  // Joe's own and Family items only. Later items and Katie's personal items stay on Home.
  const mine = items.filter(i => !i.completed && i.due_date && (i.user_id === null || i.user_id === user?.id));
  const overdue = mine.filter(i => i.due_date! < today).sort(byDue);
  const dueToday = mine.filter(i => i.due_date === today).sort(byDue);
  const groups = [
    { label: 'Overdue', danger: true, items: overdue },
    { label: 'Today', danger: false, items: dueToday },
  ].filter(g => g.items.length > 0);

  const row = (item: HomeListItem) => (
    <ListRow key={item.id} item={item} onToggle={() => toggle(item)} onDelete={() => requestDelete(item)} onEdit={() => setEditing(item)}
      stacked dot={ownerOf(item.user_id)?.color} repeat={!!item.recurrence} bell={hasReminder(item.id)}
      meta={[item.due_date === today ? 'Today' : fmtShort(item.due_date!), fmtTime(item.due_time)].filter(Boolean).join(' · ')} />
  );

  return (
    <TodayCard label="To do">
      {loading ? <WidgetSkeleton rows={2} /> : groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">All clear for today.</p>
      ) : (
        <div className="space-y-3">
          {groups.map(group => (
            <div key={group.label}>
              <p className={`mb-0.5 text-[11px] font-semibold uppercase tracking-wide ${group.danger ? 'text-destructive' : 'text-muted-foreground'}`}>{group.label}</p>
              <ul className="divide-y divide-border">{group.items.map(row)}</ul>
            </div>
          ))}
        </div>
      )}
      <ListItemEditSheet item={editing} kind="todo" owners={owners} onClose={() => setEditing(null)} onSave={update}
        reminder={editing ? reminders[editing.id] ?? null : null}
        onSaveReminder={editing ? (rule, due, customAt) => saveReminder(editing.id, rule, due, customAt) : undefined}
        onDelete={id => { const item = items.find(x => x.id === id); if (item) requestDelete(item); }} />
      <AlertDialog open={!!deleting} onOpenChange={open => { if (!open) setDeleting(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete repeating to do?</AlertDialogTitle>
            <AlertDialogDescription>"{deleting?.text}" repeats. Delete just this one, or stop it repeating?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleting) skipOccurrence(deleting); setDeleting(null); setEditing(null); }}>Delete this one</AlertDialogAction>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (deleting) remove(deleting.id); setDeleting(null); setEditing(null); }}>Stop repeating and delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </TodayCard>
  );
}

/** Home's to do data and edit sheet, scoped to what is due on Today. */
export function TodayTodos({ today }: { today: string }) {
  return <HomeDataProvider><TodayTodosInner today={today} /></HomeDataProvider>;
}
