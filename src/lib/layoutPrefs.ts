import { supabase } from '@/integrations/supabase/client';
import { isActivePreviewId } from '@/lib/preview';

export type LayoutPref = 'cards' | 'calendar_visibility' | 'todo_visibility' | 'budget_prefs';

/**
 * One saved display choice from a person's layout row. For the signed-in person it is read directly;
 * in "View as" it comes from a read-only database function that returns display choices only.
 */
export async function loadLayoutPref(userId: string, pref: LayoutPref): Promise<{ data: Record<string, unknown> | null; error: unknown }> {
  // Only while that person is being previewed: their own sign-in always reads their own row.
  if (isActivePreviewId(userId)) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase as any).rpc('get_member_display_prefs', { _user_id: userId });
    return { data: data && typeof data === 'object' ? { [pref]: (data as Record<string, unknown>)[pref] } : null, error };
  }
  const { data, error } = await supabase.from('user_home_layouts').select(pref).eq('user_id', userId).maybeSingle();
  return { data: (data as Record<string, unknown> | null) ?? null, error };
}
