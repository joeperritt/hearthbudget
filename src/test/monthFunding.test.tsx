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
      or: (expr: string) => {
        const starts = expr.split(',').map(x => x.replace('description.ilike.', '').replace('%', '').toLowerCase());
        return (filters.push(r => starts.some(x => String(r.description).toLowerCase().startsWith(x))), q);
      },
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
import { bankAmount, bankCheck, fundingTotals, incomeMonthOf, leftInSavingsLine, netRows, planSources, EMPTY_FUNDING, IncomeSource } from '@/lib/monthFunding';
import { planNetTakeHome } from '@/lib/monthFundingData';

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
    income_entries: [{ id: 'd12', source_id: 'jd', month: 12, amount: 8000 }, { id: 'e12', source_id: 'b3', month: 12, amount: 1492.31 }, { id: 'e11', source_id: 'b3', month: 11, amount: 1999.05 }, { id: 'g12', source_id: 'jw', month: 12, amount: 55231.75 }],
    income_deposits: [
      { entry_id: 'e12', amount: 1021.13, source: 'bank', skipped: false }, { entry_id: 'e12', amount: 471.18, source: 'bank', skipped: false },
      { entry_id: 'e12', amount: 300, source: 'bank', skipped: true }, { entry_id: 'e12', amount: 50, source: 'manual', skipped: false },
      { entry_id: 'e11', amount: 904.87, source: 'bank', skipped: false }, { entry_id: 'e11', amount: 1094.18, source: 'bank', skipped: false },
    ],
    transactions: [
      { date: '2027-01-15', description: 'BARRE COLUMBIA L PAYROLL 270115 1S86 PERRITT,KATHERINE', amount: -1000.5, account: 'checking' },
      { date: '2027-02-01', description: 'BARRE COLUMBIA L PAYROLL 270129 2S86 PERRITT,KATHERINE', amount: -400, account: 'checking' },
      { date: '2027-01-20', description: 'COFFEE', amount: 9, account: 'checking' },
      // December, as it really landed in checking.
      { id: 't-b1', date: '2026-12-15', description: 'BARRE COLUMBIA L PAYROLL 261215 9S86 PERRITT,KATHERINE', amount: -1021.13, account: 'checking' },
      { id: 't-b2', date: '2026-12-31', description: 'BARRE COLUMBIA L PAYROLL 261231 3S86 PERRITT,KATHERINE', amount: -471.18, account: 'checking' },
      { id: 't-reimb', date: '2026-12-29', description: 'BLACKBRIDGE FINA PAYROLL 261229 0182 JOE PERRITT', amount: -8000, account: 'checking' },
      { id: 't-joe', date: '2026-12-30', description: 'BLACKBRIDGE FINA PAYROLL 261230 0182 JOE PERRITT', amount: -33760.78, account: 'checking' },
      { id: 't-katie', date: '2026-12-30', description: 'BLACKBRIDGE FINA PAYROLL 261230 0182 KATHERINE PERRITT', amount: -455.85, account: 'checking' },
      { id: 't-nov', date: '2026-11-30', description: 'BLACKBRIDGE FINA PAYROLL 261130 0182 JOE PERRITT', amount: -20891.74, account: 'checking' },
      { id: 't-card', date: '2026-12-30', description: 'BLACKBRIDGE FINA PAYROLL 261230 0182 JOE PERRITT', amount: -5000, account: 'joe-amex' },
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
  it('Left in savings = Total net take home − Move to checking, with no transfer counted as zero', () => {
    const f = {
      ...EMPTY_FUNDING,
      net_income: { 'Joe Blackbridge W2': 33760.78, 'Katie Blackbridge W2': 455.85, 'Joe Blackbridge Distributions': 8000 },
      checking_balance: 1956.49,
      credit_card_due: 20000,
    };
    expect(fundingTotals(netRows(SOURCES, f, s => (s.bank_match ? 1492.31 : null)), f, BUDGET)).toMatchObject({
      totalNet: 43708.94, move: 30043.51, leftInSavings: 13665.43,
    });
    const noTransfer = { ...f, checking_balance: 12500, credit_card_due: 500 };
    expect(fundingTotals(rows({}), noTransfer, BUDGET)).toMatchObject({ move: 0, transferNeeded: false, leftInSavings: 1492.31 });
  });
  it('Left in savings is green with the after-transfer line when positive', async () => {
    card('2027-01');
    await screen.findByLabelText('Joe Blackbridge W2 net');
    type('Joe Blackbridge W2 net', '11000');
    type('Checking balance', '10000');
    type('Credit card due', '0');
    await waitFor(() => expect(screen.getByTestId('left-in-savings').textContent).toBe('$10,492.31'));
    expect(screen.getByTestId('left-in-savings').className).toMatch(/green/);
    expect(screen.getByText('$10,492.31 stays in savings after the transfer')).toBeInTheDocument();
  });
  it('Left in savings is red with the transfer shortfall line when negative', async () => {
    card('2027-01');
    await screen.findByLabelText('Joe Blackbridge W2 net');
    type('Joe Blackbridge W2 net', '10000');
    type('Checking balance', '0');
    type('Credit card due', '0');
    await waitFor(() => expect(screen.getByTestId('left-in-savings').textContent).toBe('-$507.69'));
    expect(screen.getByTestId('left-in-savings').className).toMatch(/destructive/);
    expect(screen.getByText("Transfer is $507.69 more than last month's income")).toBeInTheDocument();
    expect(leftInSavingsLine(0)).toBe('$0.00 stays in savings after the transfer');
  });
  it('Left in savings waits for both checking and credit card balances', async () => {
    card('2027-01');
    await screen.findByLabelText('Checking balance');
    const message = "Enter checking and card balances to see what's left";
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.queryByTestId('left-in-savings')).toBeNull();
    type('Checking balance', '2100');
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.queryByTestId('left-in-savings')).toBeNull();
    type('Credit card due', '6400.25');
    expect(screen.getByTestId('left-in-savings').textContent).toBe('-$14,807.94');
    expect(screen.queryByText(message)).toBeNull();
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

describe('Check against bank', () => {
  const region = (name: string) => within(screen.getByRole('dialog')).getByRole('region', { name });
  const open = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Check against bank' }));
    await within(await screen.findByRole('dialog')).findByRole('region', { name: 'Joe Blackbridge W2' });
  };
  const onlyFunding = () => expect(new Set(db.writes.map(w => w.table))).toEqual(new Set(['budget_month_funding']));

  it('splits the shared Blackbridge paychecks at $2,000: under is Katie, $2,000 or more is Joe', () => {
    const tx = (id: string, amount: number) => ({ id, date: '2026-12-30', description: 'BLACKBRIDGE FINA PAYROLL 261230 X', amount: -amount, account: 'checking' });
    const c = bankCheck(netRows(SOURCES, EMPTY_FUNDING, () => null), [tx('a', 1999.99), tx('b', 2000), tx('c', 455.85)], [], '2026-12', () => null);
    expect(c.find(x => x.name === 'Katie Blackbridge W2')).toMatchObject({ total: 2455.84, deposits: [{ id: 'c' }, { id: 'a' }] });
    expect(c.find(x => x.name === 'Joe Blackbridge W2')).toMatchObject({ total: 2000, deposits: [{ id: 'b' }] });
  });

  it('shows typed, bank and difference with each deposit; leaving one out is remembered; Use bank amounts updates the totals', async () => {
    const first = card('2027-01');
    await waitFor(() => expect(screen.getByTestId('total-net').textContent).toBe('$1,492.31'));
    type('Joe Blackbridge W2 net', '30000');
    type('Katie Blackbridge W2 net', '500');
    type('Joe Blackbridge Distributions net', '7000');
    type('Checking balance', '2100');
    type('Credit card due', '6400.25');
    await open();

    const joe = region('Joe Blackbridge W2');
    expect(within(joe).getByTestId('typed').textContent).toBe('$30,000.00');
    expect(within(joe).getByTestId('bank').textContent).toBe('$41,760.78');
    expect(within(joe).getByTestId('diff').textContent).toBe('+$11,760.78');
    // Only December checking deposits: not November's, not another account's.
    expect(within(joe).getAllByRole('checkbox')).toHaveLength(2);
    fireEvent.click(within(joe).getByRole('checkbox', { name: 'Dec 29, 2026 $8,000.00' }));
    expect(within(joe).getByTestId('bank').textContent).toBe('$33,760.78');
    expect(within(joe).getByTestId('diff').textContent).toBe('+$3,760.78');
    await waitFor(() => expect(saved('2027-01')?.excluded_deposits).toEqual(['t-reimb']));

    expect(within(region('Katie Blackbridge W2')).getByTestId('bank').textContent).toBe('$455.85');
    expect(within(region('Katie Blackbridge W2')).getByTestId('diff').textContent).toBe('-$44.15');
    expect(within(region('Katie Barre3')).getByTestId('bank').textContent).toBe('$1,492.31');
    const dist = region('Joe Blackbridge Distributions');
    expect(within(dist).getByText('Tracker')).toBeInTheDocument();
    expect(within(dist).getByTestId('bank').textContent).toBe('$8,000.00');

    // Nothing typed has changed yet.
    expect(screen.getByTestId('total-net').textContent).toBe('$38,992.31');
    fireEvent.click(screen.getByRole('button', { name: 'Use bank amounts' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('total-net').textContent).toBe('$43,708.94');
    expect(screen.getByTestId('left-in-savings').textContent).toBe('$27,408.69');
    expect(screen.getByTestId('move-to-checking').textContent).toBe('$16,300.25');
    expect((screen.getByLabelText('Joe Blackbridge W2 net') as HTMLInputElement).value).toBe('33,760.78');
    expect(screen.getAllByText('from bank')).toHaveLength(3);
    expect(screen.getByText('from Income tracker')).toBeInTheDocument();
    await waitFor(() => expect(saved('2027-01')?.net_income).toEqual({ 'Joe Blackbridge W2': 33760.78, 'Katie Blackbridge W2': 455.85, 'Joe Blackbridge Distributions': 8000 }));
    onlyFunding();

    // Typing over a bank amount drops its label.
    type('Katie Blackbridge W2 net', '460');
    expect(screen.getAllByText('from bank')).toHaveLength(2);
    await waitFor(() => expect(saved('2027-01')?.bank_sources).not.toContain('Katie Blackbridge W2'));
    first.unmount();

    // Next time the reimbursement is still left out.
    card('2027-01');
    await open();
    expect(within(region('Joe Blackbridge W2')).getByRole('checkbox', { name: 'Dec 29, 2026 $8,000.00' })).not.toBeChecked();
    expect(within(region('Joe Blackbridge W2')).getByTestId('bank').textContent).toBe('$33,760.78');
    onlyFunding();
    expect(db.tables.transactions.find(t => t.id === 't-reimb').amount).toBe(-8000);
    expect(db.tables.income_entries.find(e => e.id === 'd12').amount).toBe(8000);
  });

  it('Cancel leaves the typed amounts alone', async () => {
    card('2027-01');
    await screen.findByLabelText('Joe Blackbridge W2 net');
    type('Joe Blackbridge W2 net', '30000');
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect((screen.getByLabelText('Joe Blackbridge W2 net') as HTMLInputElement).value).toBe('30,000.00');
    expect(screen.queryByText('from Income tracker')).toBeNull();
  });

  it('Distributions missing from the tracker says so and keeps what was typed', async () => {
    card('2027-02');
    await screen.findByLabelText('Joe Blackbridge Distributions net');
    type('Joe Blackbridge Distributions net', '7000');
    type('Joe Blackbridge W2 net', '25000');
    await open();
    expect(within(region('Joe Blackbridge Distributions')).getByText(/Not in Income tracker/)).toBeInTheDocument();
    expect(within(region('Joe Blackbridge W2')).getByText(/No deposits found/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Use bank amounts' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect((screen.getByLabelText('Joe Blackbridge Distributions net') as HTMLInputElement).value).toBe('7,000.00');
    expect((screen.getByLabelText('Joe Blackbridge W2 net') as HTMLInputElement).value).toBe('25,000.00');
  });
});

describe('budget analysis income', () => {
  it('uses the plan month\'s Total net take home, not the old saved average', async () => {
    db.tables.households = [{ id: HH, planning_data: { netIncome: '42216.63' } }];
    db.tables.budget_month_funding.push({ household_id: HH, month: '2027-01', net_income: { 'Joe Blackbridge W2': 33760.78 }, one_offs: [{ id: '1', name: 'Gift', amount: 100 }], checking_balance: null, credit_card_due: null });
    expect(await planNetTakeHome('2027-01', HH)).toBe(35353.09);
    expect(await planNetTakeHome('2027-03', HH)).toBe(0);
    expect(db.writes).toEqual([]);
  });
});
