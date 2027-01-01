CREATE OR REPLACE FUNCTION public.habit_log_protect_workout_log()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE _kind text;
BEGIN
  SELECT kind INTO _kind FROM public.habit_definitions WHERE id = COALESCE(OLD.habit_id, NEW.habit_id);
  IF _kind = 'workout_log' THEN RAISE EXCEPTION 'This goal keeps a workout log; its earlier counts are read only'; END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER habit_logs_protect_workout_log BEFORE INSERT OR UPDATE OR DELETE ON public.habit_logs
  FOR EACH ROW EXECUTE FUNCTION public.habit_log_protect_workout_log();