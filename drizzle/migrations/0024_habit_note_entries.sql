ALTER TABLE public.habit_definitions DROP CONSTRAINT habit_definitions_kind_check;
ALTER TABLE public.habit_definitions ADD CONSTRAINT habit_definitions_kind_check CHECK (kind = ANY (ARRAY['yes_no'::text, 'counter'::text, 'note_log'::text]));

CREATE TABLE public.habit_note_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL,
  user_id uuid NOT NULL,
  habit_id uuid NOT NULL REFERENCES public.habit_definitions(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  recipient text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.habit_note_entries TO authenticated;
GRANT ALL ON public.habit_note_entries TO service_role;
ALTER TABLE public.habit_note_entries ENABLE ROW LEVEL SECURITY;

CREATE INDEX habit_note_entries_user_date_idx ON public.habit_note_entries (user_id, entry_date DESC);
CREATE INDEX habit_note_entries_habit_idx ON public.habit_note_entries (habit_id);
CREATE INDEX habit_note_entries_household_idx ON public.habit_note_entries (household_id);

CREATE POLICY "Household reads note entries" ON public.habit_note_entries FOR SELECT TO authenticated
  USING (household_id = (SELECT public.get_household_id()));
CREATE POLICY "Owner inserts note entries" ON public.habit_note_entries FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND household_id = (SELECT public.get_household_id()));
CREATE POLICY "Owner updates note entries" ON public.habit_note_entries FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND household_id = (SELECT public.get_household_id()));
CREATE POLICY "Owner deletes note entries" ON public.habit_note_entries FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.habit_note_entry_validate()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE _start date; _owner uuid; _kind text;
BEGIN
  SELECT start_date, user_id, kind INTO _start, _owner, _kind FROM public.habit_definitions WHERE id = NEW.habit_id;
  IF _owner IS DISTINCT FROM NEW.user_id THEN RAISE EXCEPTION 'Habit belongs to another user'; END IF;
  IF _kind IS DISTINCT FROM 'note_log' THEN RAISE EXCEPTION 'This goal does not keep a note log'; END IF;
  NEW.recipient := btrim(NEW.recipient);
  IF NEW.recipient = '' OR length(NEW.recipient) > 80 THEN RAISE EXCEPTION 'A name of 1 to 80 characters is required'; END IF;
  IF NEW.entry_date < _start THEN RAISE EXCEPTION 'Days before % cannot be logged', _start; END IF;
  IF NEW.entry_date > (now() AT TIME ZONE 'America/New_York')::date THEN RAISE EXCEPTION 'Future days cannot be logged'; END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER habit_note_entries_household BEFORE INSERT ON public.habit_note_entries FOR EACH ROW EXECUTE FUNCTION public.set_household_id_default();
CREATE TRIGGER habit_note_entries_validate BEFORE INSERT OR UPDATE ON public.habit_note_entries FOR EACH ROW EXECUTE FUNCTION public.habit_note_entry_validate();
CREATE TRIGGER habit_note_entries_updated BEFORE UPDATE ON public.habit_note_entries FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();