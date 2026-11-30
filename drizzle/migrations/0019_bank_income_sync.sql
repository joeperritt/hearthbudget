ALTER TABLE public.income_sources ADD COLUMN bank_match text, ADD COLUMN bank_account text;
ALTER TABLE public.income_deposits ADD COLUMN transaction_ref text, ADD COLUMN pay_date date,
  ADD COLUMN source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','bank')),
  ADD COLUMN skipped boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX income_deposits_entry_ref_key ON public.income_deposits (entry_id, transaction_ref) WHERE transaction_ref IS NOT NULL;

UPDATE public.income_sources SET bank_match = 'BARRE COLUMBIA L PAYROLL', bank_account = 'checking'
 WHERE id = '61a2084c-fa3c-4665-ab30-ceac8fb8d2d5';

CREATE OR REPLACE FUNCTION public.income_source_inherit_bank_rule()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF NEW.bank_match IS NULL THEN
    SELECT s.bank_match, s.bank_account INTO NEW.bank_match, NEW.bank_account
      FROM public.income_sources s
     WHERE s.household_id = NEW.household_id AND lower(s.name) = lower(NEW.name) AND s.bank_match IS NOT NULL AND s.year <> NEW.year
     ORDER BY s.year DESC LIMIT 1;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER income_sources_inherit_bank_rule BEFORE INSERT ON public.income_sources
  FOR EACH ROW EXECUTE FUNCTION public.income_source_inherit_bank_rule();

CREATE OR REPLACE FUNCTION public.income_deposits_sync()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
DECLARE _e uuid; _sum numeric;
BEGIN
  FOR _e IN SELECT DISTINCT x FROM unnest(ARRAY[CASE WHEN TG_OP <> 'DELETE' THEN NEW.entry_id END, CASE WHEN TG_OP <> 'INSERT' THEN OLD.entry_id END]) x WHERE x IS NOT NULL LOOP
    IF EXISTS (SELECT 1 FROM public.income_deposits WHERE entry_id = _e) THEN
      SELECT coalesce(sum(amount) FILTER (WHERE NOT skipped), 0) INTO _sum FROM public.income_deposits WHERE entry_id = _e;
      UPDATE public.income_entries SET amount = _sum WHERE id = _e AND amount IS DISTINCT FROM _sum;
    ELSE
      DELETE FROM public.income_entries WHERE id = _e;
    END IF;
  END LOOP;
  RETURN NULL;
END $function$;

CREATE OR REPLACE FUNCTION public.sync_bank_income()
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public' AS $$
DECLARE n integer := 0; c integer;
BEGIN
  -- make sure entries exist for every month that has a matching paycheck
  WITH pay AS (
    SELECT DISTINCT s.id AS source_id, s.household_id,
      coalesce(to_date(substring(t.description FROM 'PAYROLL (\d{6})'), 'YYMMDD'), t.date) AS pay_date, abs(t.amount) AS amt, s.year
    FROM public.income_sources s
    JOIN public.transactions t ON t.household_id = s.household_id AND t.account = s.bank_account
     AND t.description ILIKE s.bank_match || '%' AND t.amount < 0
    WHERE s.bank_match IS NOT NULL AND s.bank_account IS NOT NULL
  )
  INSERT INTO public.income_entries (household_id, source_id, month, amount)
  SELECT DISTINCT household_id, source_id, extract(month FROM pay_date)::int, 0 FROM pay
  WHERE extract(year FROM pay_date)::int = year
  ON CONFLICT (source_id, month) DO NOTHING;

  WITH pay AS (
    SELECT DISTINCT s.id AS source_id, s.household_id, s.year,
      coalesce(to_date(substring(t.description FROM 'PAYROLL (\d{6})'), 'YYMMDD'), t.date) AS pay_date, abs(t.amount) AS amt
    FROM public.income_sources s
    JOIN public.transactions t ON t.household_id = s.household_id AND t.account = s.bank_account
     AND t.description ILIKE s.bank_match || '%' AND t.amount < 0
    WHERE s.bank_match IS NOT NULL AND s.bank_account IS NOT NULL
  ), fresh AS (
    SELECT p.*, e.id AS entry_id, to_char(p.pay_date, 'YYYY-MM-DD') || ':' || p.amt::text AS ref
    FROM pay p JOIN public.income_entries e ON e.source_id = p.source_id AND e.month = extract(month FROM p.pay_date)::int
    WHERE extract(year FROM p.pay_date)::int = p.year
      AND NOT EXISTS (SELECT 1 FROM public.income_deposits d WHERE d.entry_id = e.id AND d.transaction_ref = to_char(p.pay_date, 'YYYY-MM-DD') || ':' || p.amt::text)
  ), numbered AS (
    SELECT f.*, (SELECT count(*) FROM public.income_deposits d WHERE d.entry_id = f.entry_id AND NOT d.skipped)
      + row_number() OVER (PARTITION BY f.entry_id ORDER BY f.pay_date, f.amt) AS k
    FROM fresh f
  )
  INSERT INTO public.income_deposits (household_id, entry_id, label, amount, sort_order, transaction_ref, pay_date, source)
  SELECT household_id, entry_id, 'Paycheck ' || k, round(amt, 2), k - 1, ref, pay_date, 'bank' FROM numbered
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS c = ROW_COUNT; n := n + c;

  -- drop empty placeholder entries created above with no deposits (e.g. all filtered)
  DELETE FROM public.income_entries e WHERE e.amount = 0
    AND NOT EXISTS (SELECT 1 FROM public.income_deposits d WHERE d.entry_id = e.id)
    AND e.source_id IN (SELECT id FROM public.income_sources WHERE bank_match IS NOT NULL);
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION public.sync_bank_income() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.sync_bank_income() TO authenticated, service_role;