import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { blockIfPreview } from '@/lib/preview';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';

/** The address Claude connects to. It is not a secret: connecting still needs Joe's sign-in. */
export const claudeConnectorUrl = () => `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/mcp`;

const TOOL_LABELS: Record<string, string> = {
  get_overview: "Read today's overview", get_goals: 'Read goals', get_budget: 'Read budget summary', get_todos: 'Read to dos',
  get_calendar: 'Read calendar', get_focus_history: 'Read focus history', get_recent_briefs: 'Read recent briefs', post_brief: 'Posted a morning brief', add_reminder: 'Added a reminder',
};
const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });

/** Joe only: switch the Claude connection on or off, copy its address, and see what Claude has done. */
export function ClaudeConnectionView({ onBack }: { onBack: () => void }) {
  const { user, profile, isAdmin } = useAuth();
  const [conn, setConn] = useState<{ enabled: boolean; last_used_at: string | null } | null>(null);
  const [calls, setCalls] = useState<{ id: string; tool_name: string; created_at: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const url = claudeConnectorUrl();

  const load = useCallback(async () => {
    if (!user) return;
    const [c, l] = await Promise.all([
      supabase.from('claude_connections').select('enabled, last_used_at').eq('user_id', user.id).maybeSingle(),
      supabase.from('claude_tool_calls').select('id, tool_name, created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50),
    ]);
    if (!c.error) setConn(c.data);
    if (!l.error) setCalls(l.data ?? []);
    setLoading(false);
  }, [user]);
  useEffect(() => { load(); }, [load]);

  const setEnabled = async (on: boolean) => {
    if (!user || !profile || !isAdmin || blockIfPreview()) return;
    const { error } = await supabase.from('claude_connections').upsert({ user_id: user.id, household_id: profile.household_id, enabled: on }, { onConflict: 'user_id' });
    if (error) { toast.error("Couldn't change that. Please try again."); return; }
    toast.success(on ? 'Claude connection is on' : 'Claude connection is off');
    load();
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { toast.error("Couldn't copy. Press and hold the address to copy it."); }
  };

  if (!isAdmin) return null;
  const on = !!conn?.enabled;

  return (
    <div className="max-w-lg mx-auto pb-12">
      <div className="px-6 pt-12 safe-top flex items-center gap-3">
        <button onClick={onBack} aria-label="Back" className="w-9 h-9 rounded-full bg-card border border-border flex items-center justify-center"><ArrowLeft size={18} /></button>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">Claude connection</h1>
      </div>

      <div className="px-6 mt-6 space-y-4">
        <div className="bg-card rounded-xl p-4 shadow-sm border border-border space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-foreground">Let Claude connect</p>
              <p className="text-xs text-muted-foreground">{on ? 'On. Turning it off stops Claude right away.' : 'Off. Claude cannot read or add anything.'}</p>
            </div>
            <Switch checked={on} disabled={loading} onCheckedChange={setEnabled} aria-label="Let Claude connect" />
          </div>
          <p className="text-xs text-muted-foreground">
            {conn?.last_used_at ? `Last used ${when(conn.last_used_at)}` : 'Not used yet'}
          </p>
        </div>

        <div className="bg-card rounded-xl p-4 shadow-sm border border-border space-y-2">
          <p className="text-sm font-semibold text-foreground">Connector address</p>
          <p className="text-xs text-muted-foreground">In Claude, add a custom connector with this address. Claude then asks you to sign in to Perritt and approve. Only your sign-in works.</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 min-w-0 break-all rounded-lg bg-muted px-2.5 py-2 text-xs text-foreground select-all">{url}</code>
            <Button variant="outline" size="sm" onClick={copy} aria-label="Copy connector address">{copied ? <Check /> : <Copy />}{copied ? 'Copied' : 'Copy'}</Button>
          </div>
        </div>

        <div className="bg-card rounded-xl p-4 shadow-sm border border-border">
          <p className="text-sm font-semibold text-foreground">Recent activity</p>
          <p className="text-xs text-muted-foreground mb-2">Each thing Claude did, newest first. Kept for 30 days.</p>
          {calls.length === 0 ? <p className="text-xs text-muted-foreground py-1">Nothing yet.</p> : (
            <ul className="divide-y divide-border">
              {calls.map(c => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="text-foreground">{TOOL_LABELS[c.tool_name] ?? c.tool_name}</span>
                  <span className="text-xs text-muted-foreground shrink-0">{when(c.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
