# Income deposits per month + Giving as % of income

## What you'll see
- **Income:** tapping a month cell opens a "Deposits" editor listing each deposit (Paycheck 1, Paycheck 2, …) with an amount, "Add another" and remove. The cell, the Total column and the Total row show the sum. Katie Barre3 always opens with two blanks; every other source opens with one.
- **Per source setting:** tapping a source's name opens a small dialog with "Deposits per month" (1–6, default 1). Removing a source works as today.
- **Giving summary card:** a new line "Giving as % of income: 10.7% · through November". It shows "–" when the year has no income entered (2025).
- **Giving month headers:** "November · $4,000.00 · 9.8% of income", or "–" when that month has no income.

## Current state (checked)
- `income_entries` holds one row per source per month (unique source_id + month). Only the Income screen reads it; no goal math uses income today.
- 2026 totals now: Joe Blackbridge W2 $283,737.59, Katie Barre3 $15,235.12, Joe Blackbridge Distributions $40,000, Katie Blackbridge W2 $2,500. That's $341,472.71 for 11 months. Step 1 of the build re-checks this against your $340,378.53 before anything moves (see Open question).
- Giving totals already count unassigned buckets and skip skipped entries. The % uses the same totals, so it matches your rule.

## Database changes (additive only)
- `income_sources.deposits_per_month integer not null default 1`, check 1–6. Set to 2 for Katie Barre3 (2026).
- New table `income_deposits`: household_id, entry_id → income_entries(id) on delete cascade, label text, amount numeric, sort_order, timestamps.
  - Access: Joe and Katie only, through the same household rules as the other 2717 tables (4 policies, `household_id = get_household_id()`). Grants go to signed-in users and the service role only, never to visitors. The shared trigger fills household_id.
- **Backfill:** each existing income_entries row gets one deposit, "Paycheck 1", with the same amount. No income_entries amount changes.
- **Keeping the total in sync:** a database trigger on income_deposits recalculates `income_entries.amount` as the sum of that entry's deposits. So the table, totals and any future goal math keep reading `income_entries.amount`. The trigger deletes the entry when its last deposit is removed, so the cell shows "–".
- **Check after migration:** sum of income_entries per source for 2026 equals the sums above, and every entry equals the sum of its deposits.

## Files
- **Changed:** `src/components/retreat/IncomeView.tsx`: the deposits editor replaces the single value dialog, plus the source settings dialog.
- **Changed:** `src/components/retreat/GivingView.tsx`: it loads income_sources and income_entries for the year and adds the summary line and the month % text.
- **New:** `src/components/retreat/DepositsDialog.tsx`
- **New:** `src/lib/givingPercent.ts`, which computes yearly % over income months only, the last income month and per-month %.
- **New:** `src/test/givingPercent.test.ts`, which tests:
  - only months with income count;
  - a month with no income gives "–";
  - a year with no income gives "–";
  - unassigned buckets count and skipped entries don't;
  - the label reads "through <last month>".
- Plus the migration and regenerated types. No other files change.

## Saving deposits
1. Ensure the income_entries row for the source and month exists.
2. Upsert or delete the deposit rows. Blank deposits aren't saved.
3. The trigger updates the month total, then the screen reloads.

## Confirmations
- No existing income or giving amounts are modified. Giving rows are untouched.
- Home, Budget, Plaid, auth, Daily Goals, Goals, Net Worth and Advisor Data are not touched.

## Open question
- Live 2026 income through November is $341,472.71, not $340,378.53. That's $1,094.18 more, likely from an edit since the seed. The migration preserves whatever is there now exactly. I'll report the per-source numbers so you can spot which cell changed.
