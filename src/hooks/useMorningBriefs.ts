import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { readSnapshot, trackRefresh, writeSnapshot } from '@/lib/snapshot';
import { blockIfPreview } from '@/lib/preview';
import { MorningBrief, focusKey, normalizeBrief } from '@/lib/brief';

export type { MorningBrief } from '@/lib/brief';

/**
 * The signed-in person's own morning briefs, newest first. Briefs are posted through the Claude
 * connection; the only thing the app saves is checking a focus item on or off.
 */
export function useMorningBriefs() {
  const { user } = useAuth();
  const uid = user?.id;
  const [seed] = useState(() => { const s = readSnapshot<Record<string, unknown>[]>(uid, 'morning-briefs'); return Array.isArray(s) ? s.map(normalizeBrief) : null; });
  const [briefs, setBriefs] = useState<MorningBrief[]>(seed ?? []);
  const [loading, setLoading] = useState(!seed);

  const load = useCallback(async () => {
    if (!uid) return;
    const { data, error } = await supabase.from('morning_briefs').select('id, brief_date, title, body, summary, focus, news, focus_done, posted_at')
      .eq('user_id', uid).order('brief_date', { ascending: false }).limit(60);
    setLoading(false);
    if (error) return; // keep what's on screen
    const list = ((data ?? []) as unknown as Record<string, unknown>[]).map(normalizeBrief);
    setBriefs(list);
    writeSnapshot(uid, 'morning-briefs', list);
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    trackRefresh(load());
    const onResume = () => { trackRefresh(load()); };
    window.addEventListener('perritt-resume', onResume);
    return () => window.removeEventListener('perritt-resume', onResume);
  }, [uid, load]);

  /** Checks one focus item of a day's brief on or off. */
  const toggleFocus = async (date: string, title: string, done: boolean) => {
    if (!uid || blockIfPreview()) return;
    const key = focusKey(title);
    setBriefs(prev => prev.map(b => {
      if (b.brief_date !== date) return b;
      const next = { ...b.focus_done };
      if (done) next[key] = new Date().toISOString(); else delete next[key];
      return { ...b, focus_done: next };
    }));
    const { data, error } = await supabase.rpc('set_brief_focus_done', { _brief_date: date, _title: title, _done: done });
    if (error || data !== true) toast.error("Couldn't save that. Please try again.");
    await load();
  };

  return { briefs, loading, toggleFocus };
}
