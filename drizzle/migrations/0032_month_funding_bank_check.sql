ALTER TABLE public.budget_month_funding
  ADD COLUMN excluded_deposits jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(excluded_deposits) = 'array' AND jsonb_array_length(excluded_deposits) <= 200),
  ADD COLUMN bank_sources jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(bank_sources) = 'array' AND jsonb_array_length(bank_sources) <= 50);
COMMENT ON COLUMN public.budget_month_funding.excluded_deposits IS 'Transaction ids left out of the bank check for this plan month (one-offs). The transactions themselves are never changed.';
COMMENT ON COLUMN public.budget_month_funding.bank_sources IS 'Income source names whose net amount was filled in by "Use bank amounts".';