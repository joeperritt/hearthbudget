import { useRef, useState, KeyboardEvent, TouchEvent, ReactNode } from 'react';
import { Bell, Check, X, Plus, Repeat } from 'lucide-react';
import { HomeListItem } from '@/hooks/useHomeList';

/** Shared list row pieces used by the To Do card. */
export function QuickAdd({ value, onChange, onSubmit, placeholder, children }: { value: string; onChange: (v: string) => void; onSubmit: () => void; placeholder: string; children?: ReactNode }) {
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') { e.preventDefault(); onSubmit(); } };
  return (
    <div className="flex items-center gap-2 mb-2">
      <input aria-label={placeholder} value={value} onChange={e => onChange(e.target.value)} onKeyDown={onKey} placeholder={placeholder} maxLength={300} enterKeyHint="done" className="auth-input flex-1 min-w-0" />
      {children}
      <button aria-label="Add" onClick={onSubmit} className="w-10 h-10 rounded-lg bg-primary text-primary-foreground flex items-center justify-center active:scale-95 shrink-0">
        <Plus size={18} />
      </button>
    </div>
  );
}

/** `stacked` (Today): the title gets its own full-width line, the tag, bell and time sit on a smaller second line, and removing happens in the edit sheet. */
export function ListRow({ item, onToggle, onDelete, onEdit, dot, meta, repeat, bell, stacked }: { item: HomeListItem; onToggle: () => void; onDelete: () => void; onEdit: () => void; dot?: string; meta?: string; repeat?: boolean; bell?: boolean; stacked?: boolean }) {
  const startX = useRef<number | null>(null);
  const [dx, setDx] = useState(0);
  const onStart = (e: TouchEvent) => { startX.current = e.touches[0].clientX; };
  const onMove = (e: TouchEvent) => { if (startX.current != null) setDx(Math.min(0, e.touches[0].clientX - startX.current)); };
  const onEnd = () => { if (dx < -80) onDelete(); setDx(0); startX.current = null; };
  const check = (
    <button onClick={onToggle} aria-label={item.completed ? 'Uncheck' : 'Check off'}
      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${item.completed ? 'bg-accent border-accent text-accent-foreground' : 'border-muted-foreground/40'}`}>
      {item.completed && <Check size={12} strokeWidth={3} />}
    </button>
  );
  if (stacked) {
    const tagged = item.source === 'claude';
    return (
      <li className="flex items-start gap-3 py-2.5">
        <span className="mt-0.5 flex shrink-0">{check}</span>
        <button onClick={onEdit} className="flex-1 min-w-0 text-left">
          <span data-testid="todo-title" className={`block text-[15px] leading-snug break-words ${item.completed ? 'line-through text-muted-foreground/60' : 'text-foreground'}`}>{item.text}</span>
          {(dot || tagged || bell || repeat || meta) && (
            <span data-testid="todo-meta" className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted-foreground">
              {dot && <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: dot }} />}
              {tagged && <span className="shrink-0 rounded-full border border-border px-1.5 text-[11px] leading-4">from Claude</span>}
              {bell && <Bell aria-label="Reminder set" className="h-3 w-3 shrink-0" />}
              {repeat && <Repeat aria-label="Repeats" className="h-3 w-3 shrink-0" />}
              {meta && <span>{meta}</span>}
            </span>
          )}
        </button>
      </li>
    );
  }
  return (
    <li className="flex items-center gap-3 py-2.5 transition-transform" style={{ transform: `translateX(${dx}px)` }} onTouchStart={onStart} onTouchMove={onMove} onTouchEnd={onEnd}>
      <button onClick={onToggle} aria-label={item.completed ? 'Uncheck' : 'Check off'}
        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${item.completed ? 'bg-accent border-accent text-accent-foreground' : 'border-muted-foreground/40'}`}>
        {item.completed && <Check size={12} strokeWidth={3} />}
      </button>
      <button onClick={onEdit} className={`flex-1 min-w-0 text-left text-sm break-words ${item.completed ? 'line-through text-muted-foreground/60' : 'text-foreground'}`}>
        <span className="inline-flex items-baseline gap-1.5">
          {dot && <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: dot }} />}
          <span>{item.text}</span>
          {repeat && <Repeat aria-label="Repeats" className="h-3 w-3 shrink-0 self-center text-muted-foreground" />}
          {bell && <Bell aria-label="Reminder set" className="h-3 w-3 shrink-0 self-center text-muted-foreground" />}
          {item.source === 'claude' && <span className="shrink-0 self-center rounded-full border border-border px-1.5 text-[10px] leading-4 text-muted-foreground">from Claude</span>}
        </span>
        {meta && <span className="block text-[11px] text-muted-foreground">{meta}</span>}
      </button>
      <button onClick={onDelete} aria-label="Delete" className="p-1 text-muted-foreground/60 active:text-destructive shrink-0"><X size={16} /></button>
    </li>
  );
}
