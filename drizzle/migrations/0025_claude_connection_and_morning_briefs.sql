CREATE TABLE public.claude_connections (
  user_id uuid PRIMARY KEY,
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT true,
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX claude_connections_household_idx ON public.claude_connections (household_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.claude_connections TO authenticated;
GRANT ALL ON public.claude_connections TO service_role;
ALTER TABLE public.claude_connections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin manages own Claude connection" ON public.claude_connections
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()) AND household_id = (SELECT public.get_household_id()) AND (SELECT public.is_current_household_admin()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND household_id = (SELECT public.get_household_id()) AND (SELECT public.is_current_household_admin()));
CREATE TRIGGER claude_connections_updated_at BEFORE UPDATE ON public.claude_connections
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.claude_tool_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.claude_connections(user_id) ON DELETE CASCADE,
  tool_name text NOT NULL CHECK (char_length(tool_name) BETWEEN 1 AND 60),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX claude_tool_calls_user_time_idx ON public.claude_tool_calls (user_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.claude_tool_calls TO authenticated;
GRANT ALL ON public.claude_tool_calls TO service_role;
ALTER TABLE public.claude_tool_calls ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own Claude log read" ON public.claude_tool_calls FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Own Claude log insert while on" ON public.claude_tool_calls FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.claude_connections c WHERE c.user_id = (SELECT auth.uid()) AND c.enabled));
CREATE POLICY "Own Claude log delete" ON public.claude_tool_calls FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Called by the connector before every tool: false when the caller has no connection switched on.
-- Runs as the caller, so the rules above decide everything.
CREATE OR REPLACE FUNCTION public.claude_begin_call(_tool text)
RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL OR NOT EXISTS (SELECT 1 FROM public.claude_connections c WHERE c.user_id = _uid AND c.enabled) THEN
    RETURN false;
  END IF;
  INSERT INTO public.claude_tool_calls (user_id, tool_name) VALUES (_uid, left(_tool, 60));
  UPDATE public.claude_connections SET last_used_at = now() WHERE user_id = _uid;
  DELETE FROM public.claude_tool_calls WHERE user_id = _uid AND created_at < now() - interval '30 days';
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.claude_begin_call(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claude_begin_call(text) TO authenticated, service_role;

CREATE TABLE public.morning_briefs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  brief_date date NOT NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, brief_date)
);
CREATE INDEX morning_briefs_household_idx ON public.morning_briefs (household_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.morning_briefs TO authenticated;
GRANT ALL ON public.morning_briefs TO service_role;
ALTER TABLE public.morning_briefs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own morning briefs" ON public.morning_briefs
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND household_id = (SELECT public.get_household_id()));
CREATE TRIGGER morning_briefs_updated_at BEFORE UPDATE ON public.morning_briefs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.home_list_items ADD COLUMN source text CHECK (source IS NULL OR source = 'claude');
CREATE UNIQUE INDEX home_list_items_claude_unique ON public.home_list_items (user_id, due_date, lower(btrim(text))) WHERE source = 'claude';