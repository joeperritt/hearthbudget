CREATE TABLE public.budget_month_funding (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  month text NOT NULL CHECK (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  net_income jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(net_income) = 'object'),
  one_offs jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(one_offs) = 'array' AND jsonb_array_length(one_offs) <= 30),
  checking_balance numeric,
  credit_card_due numeric,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (household_id, month)
);
COMMENT ON TABLE public.budget_month_funding IS 'Per plan month: net income typed per source (funded by the previous month), one-off income, and the 1st-of-month transfer inputs. Separate from the 2717 income tracker.';

GRANT SELECT, INSERT, UPDATE ON public.budget_month_funding TO authenticated;
GRANT ALL ON public.budget_month_funding TO service_role;

ALTER TABLE public.budget_month_funding ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Household members can view month funding" ON public.budget_month_funding
  FOR SELECT TO authenticated USING (household_id = public.get_household_id());
CREATE POLICY "Household members can insert month funding" ON public.budget_month_funding
  FOR INSERT TO authenticated WITH CHECK (household_id = public.get_household_id());
CREATE POLICY "Household members can update month funding" ON public.budget_month_funding
  FOR UPDATE TO authenticated USING (household_id = public.get_household_id()) WITH CHECK (household_id = public.get_household_id());

CREATE TRIGGER budget_month_funding_household BEFORE INSERT ON public.budget_month_funding
  FOR EACH ROW EXECUTE FUNCTION public.set_household_id_default();
CREATE TRIGGER budget_month_funding_updated BEFORE UPDATE ON public.budget_month_funding
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();