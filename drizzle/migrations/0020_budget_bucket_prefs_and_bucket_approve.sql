ALTER TABLE public.user_home_layouts ADD COLUMN budget_prefs jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE OR REPLACE FUNCTION public.set_budget_pref(pref_key text, pref_value boolean)
RETURNS void
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF pref_key NOT IN ('show_other_buckets') THEN RAISE EXCEPTION 'Unknown preference'; END IF;
  INSERT INTO public.user_home_layouts (user_id, cards, budget_prefs, updated_at)
  VALUES (auth.uid(), '["calendar","todo","goals"]'::jsonb, jsonb_build_object(pref_key, pref_value), now())
  ON CONFLICT (user_id) DO UPDATE SET budget_prefs = public.user_home_layouts.budget_prefs || jsonb_build_object(pref_key, pref_value), updated_at = now();
END; $function$;
REVOKE ALL ON FUNCTION public.set_budget_pref(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_budget_pref(text, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.assign_giving_bucket(_entry_id uuid, _gifts jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE e public.giving_entries%ROWTYPE; g jsonb; i int := 0; total numeric := 0; own_name boolean;
BEGIN
  SELECT * INTO e FROM public.giving_entries WHERE id = _entry_id AND unassigned FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'This bucket is no longer available'; END IF;
  IF jsonb_typeof(_gifts) <> 'array' OR jsonb_array_length(_gifts) = 0 THEN RAISE EXCEPTION 'Add at least one gift'; END IF;
  FOR g IN SELECT * FROM jsonb_array_elements(_gifts) LOOP
    IF coalesce((g->>'amount')::numeric, 0) <= 0 OR btrim(coalesce(g->>'recipient','')) = '' THEN RAISE EXCEPTION 'Each gift needs a recipient and amount'; END IF;
    total := total + (g->>'amount')::numeric;
  END LOOP;
  -- Approving the bucket as one gift under its own name may adjust the amount up or down.
  own_name := jsonb_array_length(_gifts) = 1 AND lower(btrim(_gifts->0->>'recipient')) = lower(btrim(e.recipient));
  IF total > e.amount AND NOT own_name THEN RAISE EXCEPTION 'Gifts add up to more than the bucket'; END IF;
  FOR g IN SELECT * FROM jsonb_array_elements(_gifts) LOOP
    IF i = 0 THEN
      UPDATE public.giving_entries SET recipient = btrim(g->>'recipient'), type = g->>'type', amount = round((g->>'amount')::numeric, 2),
        notes = coalesce(nullif(btrim(coalesce(g->>'notes','')), ''), notes), unassigned = false WHERE id = e.id;
    ELSE
      INSERT INTO public.giving_entries (household_id, gift_date, type, recipient, amount, notes, split_from)
      VALUES (e.household_id, e.gift_date, g->>'type', btrim(g->>'recipient'), round((g->>'amount')::numeric, 2), nullif(btrim(coalesce(g->>'notes','')), ''), e.id);
    END IF;
    i := i + 1;
  END LOOP;
END $function$;