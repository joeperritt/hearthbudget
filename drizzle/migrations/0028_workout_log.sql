ALTER TABLE public.habit_definitions DROP CONSTRAINT habit_definitions_kind_check;
ALTER TABLE public.habit_definitions ADD CONSTRAINT habit_definitions_kind_check CHECK (kind = ANY (ARRAY['yes_no'::text, 'counter'::text, 'note_log'::text, 'workout_log'::text]));
ALTER TABLE public.habit_definitions ADD COLUMN sub_target integer CHECK (sub_target IS NULL OR sub_target >= 1);
COMMENT ON COLUMN public.habit_definitions.sub_target IS 'workout_log goals: how many of the period''s workouts should be Weightlifting';

CREATE TABLE public.habit_workout_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL,
  user_id uuid NOT NULL,
  habit_id uuid NOT NULL REFERENCES public.habit_definitions(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  workout_type text NOT NULL CHECK (workout_type = ANY (ARRAY['weightlifting','long_walk','jog','golf','basketball','other'])),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.habit_workout_entries TO authenticated;
GRANT ALL ON public.habit_workout_entries TO service_role;
ALTER TABLE public.habit_workout_entries ENABLE ROW LEVEL SECURITY;

CREATE INDEX habit_workout_entries_user_date_idx ON public.habit_workout_entries (user_id, entry_date DESC);
CREATE INDEX habit_workout_entries_habit_idx ON public.habit_workout_entries (habit_id);
CREATE INDEX habit_workout_entries_household_idx ON public.habit_workout_entries (household_id);

CREATE POLICY "Household reads workout entries" ON public.habit_workout_entries FOR SELECT TO authenticated
  USING (household_id = (SELECT public.get_household_id()));
CREATE POLICY "Owner inserts workout entries" ON public.habit_workout_entries FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND household_id = (SELECT public.get_household_id()));
CREATE POLICY "Owner updates workout entries" ON public.habit_workout_entries FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND household_id = (SELECT public.get_household_id()));
CREATE POLICY "Owner deletes workout entries" ON public.habit_workout_entries FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.habit_workout_entry_validate()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE _start date; _owner uuid; _kind text;
BEGIN
  SELECT start_date, user_id, kind INTO _start, _owner, _kind FROM public.habit_definitions WHERE id = NEW.habit_id;
  IF _owner IS DISTINCT FROM NEW.user_id THEN RAISE EXCEPTION 'Habit belongs to another user'; END IF;
  IF _kind IS DISTINCT FROM 'workout_log' THEN RAISE EXCEPTION 'This goal does not keep a workout log'; END IF;
  NEW.note := NULLIF(btrim(COALESCE(NEW.note, '')), '');
  IF NEW.workout_type <> 'other' THEN NEW.note := NULL; END IF;
  IF length(NEW.note) > 80 THEN RAISE EXCEPTION 'The note can be up to 80 characters'; END IF;
  IF NEW.entry_date < _start THEN RAISE EXCEPTION 'Days before % cannot be logged', _start; END IF;
  IF NEW.entry_date > (now() AT TIME ZONE 'America/New_York')::date THEN RAISE EXCEPTION 'Future days cannot be logged'; END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER habit_workout_entries_household BEFORE INSERT ON public.habit_workout_entries FOR EACH ROW EXECUTE FUNCTION public.set_household_id_default();
CREATE TRIGGER habit_workout_entries_validate BEFORE INSERT OR UPDATE ON public.habit_workout_entries FOR EACH ROW EXECUTE FUNCTION public.habit_workout_entry_validate();
CREATE TRIGGER habit_workout_entries_updated BEFORE UPDATE ON public.habit_workout_entries FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();