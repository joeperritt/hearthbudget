import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { readSnapshot, trackRefresh, writeSnapshot } from '@/lib/snapshot';

export interface MorningBrief { id: string; brief_date: string; title: string; body: string }

/** The signed-in person's own morning briefs, newest first. Read only: briefs are posted through the Claude connection. */
export function useMorningBriefs() {
  const { user } = useAuth();
  const uid = user?.id;
  const [seed] = useState(() => { const s = readSnapshot<MorningBrief[]>(uid, 'morning-briefs'); return Array.isArray(s) ? s : null; });
  const [briefs, setBriefs] = useState<MorningBrief[]>(seed ?? []);

  const load = useCallback(async () => {
    if (!uid) return;
    const { data, error } = await supabase.from('morning_briefs').select('id, brief_date, title, body')
      .eq('user_id', uid).order('brief_date', { ascending: false }).limit(60);
    if (error) return; // keep what's on screen
    setBriefs(data ?? []);
    writeSnapshot(uid, 'morning-briefs', data ?? []);
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    trackRefresh(load());
    const onResume = () => { trackRefresh(load()); };
    window.addEventListener('perritt-resume', onResume);
    return () => window.removeEventListener('perritt-resume', onResume);
  }, [uid, load]);

  return { briefs };
}
