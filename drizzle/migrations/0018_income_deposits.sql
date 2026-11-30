ALTER TABLE public.income_sources ADD COLUMN deposits_per_month integer NOT NULL DEFAULT 1 CHECK (deposits_per_month BETWEEN 1 AND 6);
UPDATE public.income_sources SET deposits_per_month = 2 WHERE name = 'Katie Barre3';

CREATE TABLE public.income_deposits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL,
  entry_id uuid NOT NULL REFERENCES public.income_entries(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT '',
  amount numeric NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.income_deposits TO authenticated;
GRANT ALL ON public.income_deposits TO service_role;
ALTER TABLE public.income_deposits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Household members can view income_deposits" ON public.income_deposits FOR SELECT TO authenticated USING (household_id = (select public.get_household_id()));
CREATE POLICY "Household members can insert income_deposits" ON public.income_deposits FOR INSERT TO authenticated WITH CHECK (household_id = (select public.get_household_id()));
CREATE POLICY "Household members can update income_deposits" ON public.income_deposits FOR UPDATE TO authenticated USING (household_id = (select public.get_household_id())) WITH CHECK (household_id = (select public.get_household_id()));
CREATE POLICY "Household members can delete income_deposits" ON public.income_deposits FOR DELETE TO authenticated USING (household_id = (select public.get_household_id()));
CREATE INDEX income_deposits_entry_idx ON public.income_deposits (entry_id, sort_order);
CREATE INDEX income_deposits_household_idx ON public.income_deposits (household_id);
CREATE TRIGGER income_deposits_household_default BEFORE INSERT ON public.income_deposits FOR EACH ROW EXECUTE FUNCTION public.set_household_id_default();
CREATE TRIGGER income_deposits_updated_at BEFORE UPDATE ON public.income_deposits FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.income_deposits_sync() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _e uuid;
BEGIN
  FOR _e IN SELECT DISTINCT x FROM unnest(ARRAY[CASE WHEN TG_OP <> 'DELETE' THEN NEW.entry_id END, CASE WHEN TG_OP <> 'INSERT' THEN OLD.entry_id END]) x WHERE x IS NOT NULL LOOP
    IF EXISTS (SELECT 1 FROM public.income_deposits WHERE entry_id = _e) THEN
      UPDATE public.income_entries SET amount = (SELECT sum(amount) FROM public.income_deposits WHERE entry_id = _e)
        WHERE id = _e AND amount IS DISTINCT FROM (SELECT sum(amount) FROM public.income_deposits WHERE entry_id = _e);
    ELSE
      DELETE FROM public.income_entries WHERE id = _e;
    END IF;
  END LOOP;
  RETURN NULL;
END $$;
CREATE TRIGGER income_deposits_sync AFTER INSERT OR UPDATE OR DELETE ON public.income_deposits FOR EACH ROW EXECUTE FUNCTION public.income_deposits_sync();

INSERT INTO public.income_deposits (household_id, entry_id, label, amount, sort_order)
SELECT household_id, id, 'Paycheck 1', amount, 0 FROM public.income_entries;