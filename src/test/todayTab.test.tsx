import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { HabitDef, HabitLog } from '@/lib/habits';

const JOE = { user: { id: 'joe' }, profile: { display_name: 'Joe', household_id: 'hh' }, isAdmin: true, preview: null };
const KATIE = { user: { id: 'katie' }, profile: { display_name: 'Katie', household_id: 'hh' }, isAdmin: false, preview: null };
// What useAuth returns while Joe is in "View as Katie": Katie's identity, not an admin, preview on.
const VIEW_AS = { ...KATIE, preview: { name: 'Katie' } };
const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
const db = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]>, rpc: [] as unknown[][], updates: [] as unknown[][] }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth.value }));
vi.mock('@/integrations/supabase/client', () => {
  const from = (name: string) => {
    let patch: Record<string, unknown> | null = null;
    const q: Record<string, unknown> = {};
    for (const m of ['select', 'order', 'limit']) q[m] = () => q;
    q.eq = (k: string, v: unknown) => {
      if (patch && k === 'id') { const row = (db.tables[name] ?? []).find(r => r.id === v); if (row) Object.assign(row, patch); db.updates.push([name, v, patch]); }
      return q;
    };
    q.update = (p: Record<string, unknown>) => { patch = p; return q; };
    q.then = (res: (v: unknown) => unknown) => Promise.resolve({ data: patch ? [{ id: 'x' }] : (db.tables[name] ?? []), error: null }).then(res);
    return q;
  };
  const channel = { on: () => channel, subscribe: () => channel };
  return { supabase: {
    from, channel: () => channel, removeChannel: () => {},
    rpc: (fn: string, args: Record<string, unknown>) => {
      db.rpc.push([fn, args]);
      const b = (db.tables.morning_briefs ?? []).find(r => r.brief_date === args._brief_date);
      if (b) b.focus_done = args._done ? { ...(b.focus_done as object), [String(args._title).trim().toLowerCase()]: '2026-12-29T14:00:00Z' } : {};
      return Promise.resolve({ data: true, error: null });
    },
  } };
});

import { BottomNav } from '@/components/keeper/BottomNav';
import { SideNav } from '@/components/keeper/SideNav';
import { TodayLine } from '@/components/today/TodayLine';
import { TodayPage } from '@/components/today/TodayPage';
import { buildCheckChips, expectedByNow, goalsBehind, showsToday } from '@/lib/todayCheck';

const TODAY = '2026-12-29'; // a Tuesday
const structured = {
  id: 'b3', brief_date: TODAY, title: 'Tuesday plan', body: '', summary: 'Quiet day. Two calls.', posted_at: '2026-12-29T10:21:00Z',
  focus: [{ title: 'Call Clete', note: 'About the trip' }, { title: 'Review Q4 plan' }, { title: 'Write Dad' }],
  news: [
    { headline: 'Fed holds rates', why: 'Client questions likely', source: 'WSJ', url: 'https://www.wsj.com/a' },
    { headline: 'Bad link', why: 'Should not be clickable', source: 'Nowhere', url: 'javascript:alert(1)' },
  ],
  focus_done: {},
};
const monday = { id: 'b2', brief_date: '2026-12-28', title: 'Monday plan', body: '', summary: null, posted_at: null, focus: [{ title: 'Send invoices' }, { title: 'Gym' }], news: [{ headline: 'Monday story', why: 'Why', source: 'AP', url: 'https://apnews.com/x' }], focus_done: { 'send invoices': '2026-12-28T15:00:00Z' } };
const sunday = { id: 'b1', brief_date: '2026-12-27', title: 'Sunday brief', body: 'Hydrate is **2/5**' };
const todo = (o: Record<string, unknown>) => ({ id: 't', text: 'x', completed: false, created_at: '', completed_at: null, user_id: 'joe', due_date: null, due_time: null, notes: null, recurrence: null, series_id: null, source: null, ...o });
const page = (p: Partial<Parameters<typeof TodayPage>[0]> = {}) => render(<TodayPage today={TODAY} unassignedCount={0} overBuckets={[]} onOpen={() => {}} {...p} />);

beforeEach(() => { auth.value = JOE; db.tables = {}; db.rpc = []; db.updates = []; });
afterEach(() => { cleanup(); localStorage.clear(); });

describe('who gets the Today tab', () => {
  it("is Joe's only: never Katie's login and never in View as Katie", () => {
    expect(showsToday(JOE)).toBe(true);
    expect(showsToday(KATIE)).toBe(false);
    expect(showsToday(VIEW_AS)).toBe(false);
    // Even if the admin flag were somehow still set, a preview hides it.
    expect(showsToday({ isAdmin: true, preview: { name: 'Katie' } })).toBe(false);
  });
  it('sits between Budget and More for Joe, on the phone bar and the desktop menu, and is absent otherwise', () => {
    const labels = (root: HTMLElement) => within(root).getAllByRole('button').map(b => b.textContent);
    const joe = render(<BottomNav activeTab="home" onTabChange={() => {}} showToday={showsToday(JOE)} />);
    expect(labels(joe.container)).toEqual(['Home', 'Budget', 'Today', 'More']);
    cleanup();
    for (const who of [KATIE, VIEW_AS]) {
      auth.value = who;
      const bar = render(<BottomNav activeTab="home" onTabChange={() => {}} showToday={showsToday(who)} />);
      expect(labels(bar.container)).toEqual(['Home', 'Budget', 'More']);
      cleanup();
      const side = render(<SideNav activeTab="home" onTabChange={() => {}} showToday={showsToday(who)} />);
      expect(within(side.container).queryByText('Today')).toBeNull();
      cleanup();
    }
    auth.value = JOE;
    const onTab = vi.fn();
    render(<SideNav activeTab="home" onTabChange={onTab} showToday />);
    fireEvent.click(screen.getByText('Today'));
    expect(onTab).toHaveBeenCalledWith('today');
  });
  it("Home shows one line that opens Today when there is a brief, nothing without one, and nothing on Katie's login", async () => {
    db.tables.morning_briefs = [structured];
    const onOpen = vi.fn();
    render(<TodayLine today={TODAY} onOpen={onOpen} />);
    fireEvent.click(await screen.findByRole('button', { name: /Today: 3 focus · 2 news/ }));
    expect(onOpen).toHaveBeenCalled();
    cleanup();
    db.tables.morning_briefs = [monday];
    const none = render(<TodayLine today={TODAY} onOpen={onOpen} />);
    await new Promise(r => setTimeout(r, 20));
    expect(none.container).toBeEmptyDOMElement();
    cleanup();
    auth.value = VIEW_AS;
    db.tables.morning_briefs = [structured];
    const katie = render(<TodayLine today={TODAY} onOpen={onOpen} />);
    await new Promise(r => setTimeout(r, 20));
    expect(katie.container).toBeEmptyDOMElement();
  });
});

describe('the Today screen', () => {
  it('shows the title, updated time, focus and news; checking a focus item saves it and crosses it out', async () => {
    db.tables.morning_briefs = [structured, monday];
    page();
    expect(await screen.findByRole('heading', { name: 'Tuesday plan' })).toBeInTheDocument();
    expect(screen.getByText('Updated 5:21 AM')).toBeInTheDocument();
    expect(screen.getByText('0 of 3 done')).toBeInTheDocument();
    expect(screen.getByText('About the trip')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Fed holds rates/ });
    expect(link).toHaveAttribute('href', 'https://www.wsj.com/a');
    expect(link).toHaveAttribute('target', '_blank');
    expect(screen.queryByRole('link', { name: /Bad link/ })).toBeNull();

    fireEvent.click(screen.getByRole('checkbox', { name: 'Call Clete' }));
    await waitFor(() => expect(db.rpc).toEqual([['set_brief_focus_done', { _brief_date: TODAY, _title: 'Call Clete', _done: true }]]));
    await waitFor(() => expect(screen.getByText('1 of 3 done')).toBeInTheDocument());
    expect(screen.getByRole('checkbox', { name: 'Call Clete' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Call Clete').className).toMatch(/line-through/);
    expect(screen.getByRole('checkbox', { name: 'Write Dad' })).toHaveAttribute('aria-checked', 'false');
  });
  it('still displays an older body-only brief, today and in Past days', async () => {
    db.tables.morning_briefs = [{ id: 'b3', brief_date: TODAY, title: 'Text brief', body: 'Hydrate is **2/5** today' }, sunday];
    page();
    expect(await screen.findByRole('heading', { name: 'Text brief' })).toBeInTheDocument();
    expect(screen.getByText(/Hydrate is/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Focus' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Sunday brief/ }));
    expect(within(await screen.findByRole('dialog')).getByText(/Hydrate is/)).toBeInTheDocument();
  });
  it('lists past days newest first and opens one read only', async () => {
    db.tables.morning_briefs = [structured, monday, sunday];
    page();
    const past = await screen.findByRole('region', { name: 'Past days' });
    expect(within(past).getAllByRole('button').map(b => b.textContent)).toEqual([expect.stringContaining('Monday plan'), expect.stringContaining('Sunday brief')]);
    expect(within(past).getByText('1/2 done')).toBeInTheDocument();
    fireEvent.click(within(past).getByRole('button', { name: /Monday plan/ }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByText('Send invoices').className).toMatch(/line-through/);
    expect(within(sheet).getByRole('link', { name: /Monday story/ })).toBeInTheDocument();
    expect(within(sheet).queryByRole('checkbox')).toBeNull();
    expect(db.rpc).toEqual([]);
  });
  it('with no brief yet shows the empty note, and still the Perritt check and From Claude', async () => {
    db.tables.morning_briefs = [monday];
    db.tables.home_list_items = [
      todo({ id: 'c1', text: 'Oil change', source: 'claude', due_date: '2026-12-30', due_time: '09:00:00' }),
      todo({ id: 'c2', text: 'Done long ago', source: 'claude', completed: true, completed_at: '2026-12-20T15:00:00Z' }),
      todo({ id: 'c3', text: 'Katie from Claude', source: 'claude', user_id: 'katie' }),
      todo({ id: 'n1', text: 'Normal to do', due_date: TODAY }),
    ];
    const onOpen = vi.fn();
    page({ unassignedCount: 4, onOpen });
    expect(await screen.findByText('Your brief usually arrives around 5:30 AM.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Today' })).toBeInTheDocument();
    const check = screen.getByRole('region', { name: 'Perritt check' });
    fireEvent.click(await within(check).findByRole('button', { name: /4 to assign/ }));
    expect(onOpen).toHaveBeenCalledWith('unassigned');
    fireEvent.click(await within(check).findByRole('button', { name: /1 to do due today/ }));
    expect(onOpen).toHaveBeenCalledWith('todos');

    const claude = screen.getByRole('region', { name: 'From Claude' });
    expect(await within(claude).findByText('Oil change')).toBeInTheDocument();
    expect(within(claude).getByText('Tomorrow · 9am')).toBeInTheDocument();
    expect(within(claude).queryByText('Done long ago')).toBeNull();
    expect(within(claude).queryByText('Katie from Claude')).toBeNull();
    expect(within(claude).queryByText('Normal to do')).toBeNull();
    // It checks off like any to do.
    fireEvent.click(within(claude).getByRole('checkbox', { name: 'Check off Oil change' }));
    await waitFor(() => expect(db.updates[0]).toEqual(['home_list_items', 'c1', expect.objectContaining({ completed: true })]));
  });
});

describe('Perritt check chips', () => {
  const habit = (o: Partial<HabitDef>): HabitDef => ({ id: 'h', user_id: 'joe', name: 'Hydrate', kind: 'yes_no', target: 5, period: 'week', section: 'daily', sort_order: 1, active: true, start_date: '2026-11-26', ...o });
  const logs = (id: string, ...days: string[]): HabitLog[] => days.map(d => ({ habit_id: id, log_date: d, value: 1 }));
  const THU = '2026-12-17'; // week of Sun Dec 13; four days finished before Thursday

  it('expects a share of the target that matches how much of the week or month is finished', () => {
    expect(expectedByNow(habit({}), '2026-12-13')).toBe(0); // Sunday: nothing finished yet
    expect(expectedByNow(habit({}), THU)).toBe(2);          // 5 x 4/7, rounded down
    expect(expectedByNow(habit({}), '2026-12-19')).toBe(4); // Saturday
    expect(expectedByNow(habit({ start_date: '2026-12-16' }), THU)).toBe(0); // started yesterday: only one day counts
    expect(expectedByNow(habit({ period: 'month', target: 1 }), '2026-12-10')).toBe(0);
    expect(expectedByNow(habit({ period: 'month', target: 1 }), '2026-12-20')).toBe(1); // past the middle of the month
  });
  it('flags only goals behind pace, with their count', () => {
    const habits = [
      habit({ id: 'hydrate', name: 'Hydrate' }),
      habit({ id: 'workout', name: 'Workouts', target: 3 }),
      habit({ id: 'note', name: 'Handwritten note', kind: 'note_log', target: 1, period: 'month', section: 'occasional' }),
      habit({ id: 'new', name: 'Brand new', start_date: '2026-12-17' }),
    ];
    const all = [...logs('hydrate', '2026-12-14'), ...logs('workout', '2026-12-13', '2026-12-15')];
    expect(goalsBehind(habits, all, THU).map(g => g.habit.name)).toEqual(['Hydrate', 'Handwritten note']);
    const chips = buildCheckChips({ habits, logs: all, today: THU, userId: 'joe', overBuckets: [], unassigned: 0, todos: [] });
    expect(chips).toEqual([
      { key: 'goal:hydrate', target: 'goals', label: 'Hydrate 1/5 this week' },
      { key: 'goal:note', target: 'goals', label: 'Handwritten note 0/1 this month' },
    ]);
  });
  it('adds buckets over budget, the unassigned count and to dos overdue or due today, each linking to its screen', () => {
    const todos = [
      { completed: false, due_date: '2026-12-27', user_id: 'joe' }, { completed: false, due_date: '2026-12-20', user_id: null },
      { completed: false, due_date: TODAY, user_id: 'joe' },
      { completed: true, due_date: '2026-12-01', user_id: 'joe' },   // done
      { completed: false, due_date: TODAY, user_id: 'katie' },       // Katie's own: never counted
      { completed: false, due_date: '2027-01-05', user_id: 'joe' },  // later
      { completed: false, due_date: null, user_id: 'joe' },          // no date
    ];
    const base = { habits: [], logs: [], today: TODAY, userId: 'joe', todos };
    expect(buildCheckChips({ ...base, overBuckets: [{ name: 'Gifts', remaining: -2021.4 }, { name: 'Dining', remaining: -12 }], unassigned: 4 })).toEqual([
      { key: 'buckets', target: 'budget', label: '2 buckets over budget' },
      { key: 'unassigned', target: 'unassigned', label: '4 to assign' },
      { key: 'overdue', target: 'todos', label: '2 to dos overdue' },
      { key: 'due-today', target: 'todos', label: '1 to do due today' },
    ]);
    expect(buildCheckChips({ ...base, todos: [], overBuckets: [{ name: 'Gifts', remaining: -2021.4 }], unassigned: 0 })).toEqual([
      { key: 'buckets', target: 'budget', label: 'Gifts over by $2,021' },
    ]);
    // Nothing to flag, and a budget that is still loading adds no chip.
    expect(buildCheckChips({ ...base, todos: [], overBuckets: null, unassigned: 0 })).toEqual([]);
  });
});
