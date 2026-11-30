import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { fmtCents } from '@/lib/netWorth';

export interface DepositDraft { id?: string; label: string; amount: string; bank?: boolean }
const parse = (s: string) => { const n = Number(s.replace(/[$,\s]/g, '')); return s.trim() === '' || !Number.isFinite(n) ? null : Math.round(n * 100) / 100; };

export function DepositsDialog({ open, title, initial, slots, onClose, onSave }: {
  open: boolean; title: string; initial: DepositDraft[]; slots: number;
  onClose: () => void; onSave: (rows: { id?: string; label: string; amount: number | null }[]) => Promise<void>;
}) {
  const [rows, setRows] = useState<DepositDraft[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    const r = [...initial];
    while (r.length < slots) r.push({ label: `Paycheck ${r.length + 1}`, amount: '' });
    setRows(r);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const bad = rows.some(r => r.amount.trim() !== '' && parse(r.amount) == null);
  const total = rows.reduce((t, r) => t + (parse(r.amount) ?? 0), 0);
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle className="font-display">{title}</DialogTitle></DialogHeader>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input aria-label={`Deposit ${i + 1} label`} value={r.label} maxLength={40} className="flex-1" onChange={e => setRows(rows.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} />
              {r.bank && <span className="text-[10px] uppercase tracking-wide rounded bg-secondary px-1.5 py-0.5 text-muted-foreground">Bank</span>}
              <Input aria-label={`Deposit ${i + 1} amount`} inputMode="decimal" placeholder="0.00" value={r.amount} className="w-28 text-right" autoFocus={i === 0} onChange={e => setRows(rows.map((x, j) => j === i ? { ...x, amount: e.target.value } : x))} />
              <button aria-label={`Remove deposit ${i + 1}`} onClick={() => setRows(rows.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-destructive"><X size={14} /></button>
            </div>
          ))}
          <Button variant="ghost" size="sm" onClick={() => setRows([...rows, { label: `Paycheck ${rows.length + 1}`, amount: '' }])}><Plus size={14} className="mr-1" />Add another</Button>
          <p className="text-sm text-muted-foreground text-right">Total <span className="font-semibold text-foreground tabular-nums">${fmtCents(total)}</span></p>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={bad || busy} onClick={async () => { setBusy(true); await onSave(rows.map(r => ({ id: r.id, label: r.label.trim(), amount: parse(r.amount) }))); setBusy(false); onClose(); }}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
