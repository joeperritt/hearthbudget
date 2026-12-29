ALTER TABLE public.morning_briefs
  ADD COLUMN summary text CHECK (summary IS NULL OR char_length(summary) <= 500),
  ADD COLUMN focus jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (CASE WHEN jsonb_typeof(focus) = 'array' THEN jsonb_array_length(focus) <= 7 ELSE false END),
  ADD COLUMN news jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (CASE WHEN jsonb_typeof(news) = 'array' THEN jsonb_array_length(news) <= 8 ELSE false END),
  ADD COLUMN focus_done jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(focus_done) = 'object'),
  ADD COLUMN posted_at timestamptz NOT NULL DEFAULT now();
UPDATE public.morning_briefs SET posted_at = updated_at WHERE true AND id IS NOT NULL;

-- A structured brief may have no free-text body.
ALTER TABLE public.morning_briefs ALTER COLUMN body SET DEFAULT '';
ALTER TABLE public.morning_briefs DROP CONSTRAINT morning_briefs_body_check;
ALTER TABLE public.morning_briefs ADD CONSTRAINT morning_briefs_body_check CHECK (char_length(body) <= 4000);

-- Checks one focus item of the caller's own brief on or off. Runs as the caller, so the table's own rules apply.
CREATE OR REPLACE FUNCTION public.set_brief_focus_done(_brief_date date, _title text, _done boolean)
RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  _uid uuid := auth.uid();
  _key text := lower(btrim(coalesce(_title, '')));
  _n integer;
BEGIN
  IF _uid IS NULL OR _key = '' OR char_length(_key) > 200 OR _done IS NULL THEN RETURN false; END IF;
  UPDATE public.morning_briefs b
     SET focus_done = CASE WHEN _done THEN b.focus_done || jsonb_build_object(_key, to_jsonb(now())) ELSE b.focus_done - _key END
   WHERE b.user_id = _uid AND b.brief_date = _brief_date
     AND EXISTS (SELECT 1 FROM jsonb_array_elements(b.focus) f WHERE lower(btrim(f->>'title')) = _key);
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n > 0;
END;
$$;
REVOKE ALL ON FUNCTION public.set_brief_focus_done(date, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_brief_focus_done(date, text, boolean) TO authenticated, service_role;