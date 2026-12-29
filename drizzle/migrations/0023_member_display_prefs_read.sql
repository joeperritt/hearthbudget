CREATE OR REPLACE FUNCTION public.get_member_display_prefs(_user_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'cards', l.cards,
    'calendar_visibility', l.calendar_visibility,
    'todo_visibility', l.todo_visibility,
    'budget_prefs', l.budget_prefs
  )
  FROM public.profiles p
  JOIN public.user_home_layouts l ON l.user_id = p.user_id
  WHERE p.user_id = _user_id
    AND auth.uid() IS NOT NULL
    AND public.is_household_admin(auth.uid(), p.household_id)
$$;

REVOKE ALL ON FUNCTION public.get_member_display_prefs(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_member_display_prefs(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_member_display_prefs(uuid) TO service_role;