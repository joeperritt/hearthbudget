import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const HH = 'hh';
const db = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, writes: [] as { table: string; op: string; row: any }[], rpcs: [] as string[] }));

vi.mock('@/integrations/supabase/client', () => {
  const from = (table: string) => {
    const filters: ((r: any) => boolean)[] = [];
    let single = false;
    const q: any = {
      select: () => q, order: () => q,
      eq: (c: string, v: any) => (filters.push(r => r[c] === v), q),
      in: (c: string, v: any[]) => (filters.push(r => v.includes(r[c])), q),
      lt: (c: string, v: any) => (filters.push(r => r[c] < v), q),
      gte: (c: string, v: any) => (filters.push(r => r[c] >= v), q),
      lte: (c: string, v: any) => (filters.push(r => r[c] <= v), q),
      ilike: (c: string, v: string) => (filters.push(r => String(r[c]).toLowerCase().startsWith(v.replace('%', '').toLowerCase())), q),
      maybeSingle: () => (single = true, q),
      upsert: (row: any) => {
        db.writes.push({ table, op: 'upsert', row });
        const rows = (db.tables[table] ??= []);
        const at = rows.findIndex(r => r.household_id === row.household_id && r.month === row.month);
        if (at >= 0) rows[at] = { ...rows[at], ...row }; else rows.push({ net_income: {}, one_offs: [], checking_balance: null, credit_card_due: null, ...row });
        return Promise.resolve({ error: null });
      },
      insert: (row: any) => (db.writes.push({ table, op: 'insert', row }), Promise.resolve({ error: null })),
      update: (row: any) => (db.writes.push({ table, op: 'update', row }), q),
      delete: () => (db.writes.push({ table, op: 'delete', row: null }), q),
      then: (ok: any, bad: any) => {
        const rows = (db.tables[table] ?? []).filter(r => filters.every(f => f(r)));
        return Promise.resolve({ data: single ? rows[0] ?? null : rows, error: null }).then(ok, bad);
      },
    };
    return q;
  };
  return { supabase: { from, rpc: (fn: string) => (db.rpcs.push(fn), Promise.resolve({ data: 0, error: null })) } };
});

import { MonthFundingCard } from '@/components/budget/MonthFundingCard';
import { bankAmount, fundingTotals, incomeMonthOf, netAfterLine, netRows, planSources, EMPTY_FUNDING, IncomeSource } from '@/lib/monthFunding';

const src = (id: string, name: string, sort_order: number, bank = false): IncomeSource & { household_id: string } =>
  ({ id, year: 2026, name, sort_order, household_id: HH, bank_match: bank ? 'BARRE COLUMBIA L PAYROLL' : null, bank_account: bank ? 'checking' : null });
const SOURCES = [src('b3', 'Katie Barre3', 0, true), src('jw', 'Joe Blackbridge W2', 1), src('kw', 'Katie Blackbridge W2', 2), src('jd', 'Joe Blackbridge Distributions', 3)];
const BUDGET = 12000;
const card = (planMonth: string, readOnly = false) =>
  render(<MonthFundingCard planMonth={planMonth} householdId={HH} budgetTotal={BUDGET} breakdown={[{ label: 'Variable', amount: 5000 }, { label: 'Fixed', amount: 7000 }]} readOnly={readOnly} />);
const type = (label: string, value: string) => { const el = screen.getByLabelText(label); fireEvent.focus(el); fireEvent.change(el, { target: { value } }); fireEvent.blur(el); };
const saved = (month: string) => db.tables.budget_month_funding?.find(r => r.month === month);

beforeEach(() => {
  db.writes.length = 0; db.rpcs.length = 0;
  db.tables = {
    income_sources: [...SOURCES],
    // The tracker holds gross for Joe; those amounts must never show up here.
    income_entries: [{ id: 'e12', source_id: 'b3', month: 12, amount: 1492.31 }, { id: 'e11', source_id: 'b3', month: 11, amount: 1999.05 }, { id: 'g12', source_id: 'jw', month: 12, amount: 55231.75 }],
    income_deposits: [
      { entry_id: 'e12', amount: 1021.13, source: 'bank', skipped: false }, { entry_id: 'e12', amount: 471.18, source: 'bank', skipped: false },
      { entry_id: 'e12', amount: 300, source: 'bank', skipped: true }, { entry_id: 'e12', amount: 50, source: 'manual', skipped: false },
      { entry_id: 'e11', amount: 904.87, source: 'bank', skipped: false }, { entry_id: 'e11', amount: 1094.18, source: 'bank', skipped: false },
    ],
    transactions: [
      { date: '2027-01-15', description: 'BARRE COLUMBIA L PAYROLL 270115 1S86 PERRITT,KATHERINE', amount: -1000.5, account: 'checking' },
      { date: '2027-02-01', description: 'BARRE COLUMBIA L PAYROLL 270129 2S86 PERRITT,KATHERINE', amount: -400, account: 'checking' },
      { date: '2027-01-04', description: 'BARRE COLUMBIA L PAYROLL 261231 3S86 PERRITT,KATHERINE', amount: -471.18, account: 'checking' },
      { date: '2027-01-20', description: 'COFFEE', amount: 9, account: 'checking' },
    ],
    budget_month_funding: [],
  };
});

describe('Katie Barre3 fills in from last month\'s bank paychecks', () => {
  it('the January plan shows December\'s matched deposits, marked "from bank", and leaves out removed and hand-added ones', async () => {
    card('2027-01');
    const box = await screen.findByLabelText('Katie Barre3 net') as HTMLInputElement;
    await waitFor(() => expect(box.value).toBe('1,492.31'));
    expect(screen.getByText('December net income')).toBeInTheDocument();
    expect(screen.getByText('from bank')).toBeInTheDocument();
    expect(screen.getByTestId('total-net').textContent).toBe('$1,492.31');
    // Joe's gross from the tracker is not used: his boxes start empty.
    expect((screen.getByLabelText('Joe Blackbridge W2 net') as HTMLInputElement).value).toBe('');
    expect(db.rpcs).toEqual(['sync_bank_income']);
  });
  it('a typed amount overrides the bank amount, and "Use bank amount" puts it back', async () => {
    card('2027-01');
    await waitFor(() => expect((screen.getByLabelText('Katie Barre3 net') as HTMLInputElement).value).toBe('1,492.31'));
    type('Katie Barre3 net', '1500');
    expect(screen.getByTestId('total-net').textContent).toBe('$1,500.00');
    expect(screen.getByText(/edited · bank \$1,492\.31/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Use bank amount' }));
    expect(screen.getByTestId('total-net').textContent).toBe('$1,492.31');
    await waitFor(() => expect(saved('2027-01')?.net_income).toEqual({}));
  });
  it('a new year without tracker sources shows last year\'s names and reads the paychecks by pay date, writing nothing to the tracker', async () => {
    card('2027-02');
    await waitFor(() => expect((screen.getByLabelText('Katie Barre3 net') as HTMLInputElement).value).toBe('1,400.50'));
    expect(screen.getByText('January net income')).toBeInTheDocument();
    expect(['Katie Barre3', 'Joe Blackbridge W2', 'Katie Blackbridge W2', 'Joe Blackbridge Distributions'].every(n => screen.getByText(n))).toBe(true);
    expect(db.tables.income_sources).toHaveLength(4);
    expect(db.writes).toEqual([]);
  });
  it('picks the right month and sources', () => {
    expect(incomeMonthOf('2027-01')).toBe('2026-12');
    expect(incomeMonthOf('2027-03')).toBe('2027-02');
    expect(planSources(SOURCES, 2027).map(s => s.name)).toEqual(SOURCES.map(s => s.name));
    expect(bankAmount(SOURCES[0], '2026-11', SOURCES, db.tables.income_entries, db.tables.income_deposits, [])).toBe(1999.05);
    expect(bankAmount(SOURCES[1], '2026-12', SOURCES, db.tables.income_entries, db.tables.income_deposits, [])).toBeNull();
  });
});

describe('typed net amounts', () => {
  it('save for their own month only and never write to the income tracker', async () => {
    const jan = card('2027-01');
    await screen.findByLabelText('Joe Blackbridge W2 net');
    type('Joe Blackbridge W2 net', '9,250.75');
    type('Katie Blackbridge W2 net', '400');
    await waitFor(() => expect(saved('2027-01')?.net_income).toEqual({ 'Joe Blackbridge W2': 9250.75, 'Katie Blackbridge W2': 400 }));
    expect(new Set(db.writes.map(w => w.table))).toEqual(new Set(['budget_month_funding']));
    expect(db.writes.every(w => w.row.month === '2027-01' && w.row.household_id === HH)).toBe(true);
    expect(db.tables.income_entries.find(e => e.id === 'g12').amount).toBe(55231.75);
    jan.unmount();

    card('2027-02');
    await screen.findByLabelText('Joe Blackbridge W2 net');
    expect((screen.getByLabelText('Joe Blackbridge W2 net') as HTMLInputElement).value).toBe('');
    type('Joe Blackbridge W2 net', '8000');
    await waitFor(() => expect(saved('2027-02')?.net_income).toEqual({ 'Joe Blackbridge W2': 8000 }));
    expect(saved('2027-01').net_income['Joe Blackbridge W2']).toBe(9250.75);
  });
  it('come back when the month is opened again', async () => {
    db.tables.budget_month_funding.push({ household_id: HH, month: '2027-01', net_income: { 'Joe Blackbridge W2': 9250.75 }, one_offs: [], checking_balance: 2100, credit_card_due: 6400.25 });
    card('2027-01');
    await waitFor(() => expect((screen.getByLabelText('Joe Blackbridge W2 net') as HTMLInputElement).value).toBe('9,250.75'));
    expect((screen.getByLabelText('Checking balance') as HTMLInputElement).value).toBe('2,100.00');
    expect(screen.getByTestId('move-to-checking').textContent).toBe('$16,300.25');
  });
  it('a closed month cannot be edited', async () => {
    card('2026-12', true);
    expect(await screen.findByLabelText('Joe Blackbridge W2 net')).toBeDisabled();
    expect(screen.getByLabelText('Checking balance')).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Add income/ })).toBeNull();
  });
});

describe('one-off income', () => {
  it('counts in its own month only', async () => {
    const jan = card('2027-01');
    await waitFor(() => expect(screen.getByTestId('total-net').textContent).toBe('$1,492.31'));
    fireEvent.click(screen.getByRole('button', { name: /Add income/ }));
    fireEvent.change(screen.getByLabelText('One-off income name'), { target: { value: 'Tax refund' } });
    type('Tax refund amount', '600');
    expect(screen.getByTestId('total-net').textContent).toBe('$2,092.31');
    await waitFor(() => expect(saved('2027-01')?.one_offs).toEqual([expect.objectContaining({ name: 'Tax refund', amount: 600 })]));
    jan.unmount();
    card('2027-02');
    await waitFor(() => expect(screen.getByTestId('total-net').textContent).toBe('$1,400.50'));
    expect(screen.queryByDisplayValue('Tax refund')).toBeNull();
  });
});

describe('totals', () => {
  const rows = (typed: Record<string, number>) => netRows(SOURCES, { ...EMPTY_FUNDING, net_income: typed }, s => (s.bank_match ? 1492.31 : null));
  it('total net take home adds the sources and one-offs; the budget total is the page\'s own', async () => {
    const f = { ...EMPTY_FUNDING, net_income: { 'Joe Blackbridge W2': 9000, 'Joe Blackbridge Distributions': 3000 }, one_offs: [{ id: '1', name: 'Gift', amount: 100.1 }] };
    expect(fundingTotals(netRows(SOURCES, f, s => (s.bank_match ? 1492.31 : null)), f, BUDGET).totalNet).toBe(13592.41);
    card('2027-01');
    expect(await screen.findByTestId('budget-total')).toHaveTextContent('$12,000.00');
    expect(within(screen.getByRole('region', { name: 'Budget' })).getByText('Total budget for January')).toBeInTheDocument();
  });
  it('net after budget is green with the savings line when positive', async () => {
    card('2027-01');
    await screen.findByLabelText('Joe Blackbridge W2 net');
    type('Joe Blackbridge W2 net', '11000');
    await waitFor(() => expect(screen.getByTestId('net-after').textContent).toBe('$492.31'));
    expect(screen.getByTestId('net-after').className).toMatch(/green/);
    expect(screen.getByText('$492.31 extra stays in savings')).toBeInTheDocument();
  });
  it('net after budget is red with the shortfall line when negative', async () => {
    card('2027-01');
    await screen.findByLabelText('Joe Blackbridge W2 net');
    type('Joe Blackbridge W2 net', '10000');
    await waitFor(() => expect(screen.getByTestId('net-after').textContent).toBe('-$507.69'));
    expect(screen.getByTestId('net-after').className).toMatch(/destructive/);
    expect(screen.getByText("Budget is $507.69 more than last month's income")).toBeInTheDocument();
    expect(netAfterLine(0)).toBe('$0.00 extra stays in savings');
  });
  it('Move to checking = credit card due + total budget − checking balance, saved per plan month', async () => {
    card('2027-01');
    await screen.findByLabelText('Checking balance');
    expect(screen.queryByTestId('move-to-checking')).toBeNull();
    type('Checking balance', '2,100');
    type('Credit card due', '6400.25');
    expect(screen.getByTestId('move-to-checking').textContent).toBe('$16,300.25');
    await waitFor(() => expect(saved('2027-01')).toMatchObject({ checking_balance: 2100, credit_card_due: 6400.25 }));
    expect(saved('2027-02')).toBeUndefined();
  });
  it('shows "No transfer needed" at zero or below', async () => {
    expect(fundingTotals(rows({}), { ...EMPTY_FUNDING, checking_balance: 12500, credit_card_due: 500 }, BUDGET)).toMatchObject({ move: 0, transferNeeded: false });
    expect(fundingTotals(rows({}), { ...EMPTY_FUNDING, checking_balance: 12499.99, credit_card_due: 500 }, BUDGET)).toMatchObject({ move: 0.01, transferNeeded: true });
    card('2027-01');
    await screen.findByLabelText('Checking balance');
    type('Checking balance', '20000');
    type('Credit card due', '500');
    expect(screen.getByTestId('move-to-checking').textContent).toBe('No transfer needed');
  });
});
