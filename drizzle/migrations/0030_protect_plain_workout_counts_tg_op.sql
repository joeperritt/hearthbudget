CREATE OR REPLACE FUNCTION public.habit_log_protect_workout_log()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE _kind text; _habit uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN _habit := NEW.habit_id; ELSE _habit := OLD.habit_id; END IF;
  SELECT kind INTO _kind FROM public.habit_definitions WHERE id = _habit;
  IF _kind = 'workout_log' THEN RAISE EXCEPTION 'This goal keeps a workout log; its earlier counts are read only'; END IF;
  IF TG_OP = 'UPDATE' AND NEW.habit_id IS DISTINCT FROM OLD.habit_id THEN
    SELECT kind INTO _kind FROM public.habit_definitions WHERE id = NEW.habit_id;
    IF _kind = 'workout_log' THEN RAISE EXCEPTION 'This goal keeps a workout log; its earlier counts are read only'; END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;