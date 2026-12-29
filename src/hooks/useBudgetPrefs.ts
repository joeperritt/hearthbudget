import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { readSnapshot, trackRefresh, writeSnapshot } from '@/lib/snapshot';
import { loadLayoutPref } from '@/lib/layoutPrefs';
import { blockIfPreview } from '@/lib/preview';

type Prefs = { show_other_buckets?: boolean };

/** Per-user Budget page choices, saved with the user's layout preferences so they follow them across devices. */
export function useBudgetPrefs() {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState<Prefs>(() => {
    const s = readSnapshot<Prefs>(user?.id, 'budget-prefs');
    return s && typeof s === 'object' && !Array.isArray(s) ? s : {};
  });
  const pending = useRef(false);

  const load = useCallback(async () => {
    if (!user) return;
    const { data, error } = await loadLayoutPref(user.id, 'budget_prefs');
    if (error || pending.current) return; // keep what's on screen
    const raw = data?.budget_prefs;
    const next: Prefs = raw && typeof raw === 'object' && !Array.isArray(raw) ? { show_other_buckets: (raw as Record<string, unknown>).show_other_buckets === true } : {};
    setPrefs(next);
    writeSnapshot(user.id, 'budget-prefs', next);
  }, [user?.id]);

  useEffect(() => {
    trackRefresh(load());
    const onResume = () => { trackRefresh(load()); };
    window.addEventListener('perritt-resume', onResume);
    return () => window.removeEventListener('perritt-resume', onResume);
  }, [load]);

  const showOther = prefs.show_other_buckets === true;
  const setShowOther = async (value: boolean) => {
    if (pending.current || !user || blockIfPreview()) return;
    pending.current = true;
    setPrefs({ show_other_buckets: value });
    const { error } = await supabase.rpc('set_budget_pref', { pref_key: 'show_other_buckets', pref_value: value });
    pending.current = false;
    if (error) { setPrefs({ show_other_buckets: !value }); toast.error("Couldn't save your choice."); }
    else writeSnapshot(user.id, 'budget-prefs', { show_other_buckets: value });
  };

  return { showOther, setShowOther };
}
