import { describe, expect, it } from 'vitest';
import { addReminder, beginCall, budgetSection, calendarSection, focusHistory, recentBriefs, goalsSection, overviewSection, postBrief, todosSection, OFF_MESSAGE, type CalendarEvent } from '@/lib/mcp/core';
import { focusKey, normalizeBrief } from '@/lib/brief';
import { briefPush, pickMorningPush } from '../../supabase/functions/_shared/morning-brief';

const JOE = 'joe-id', KATIE = 'katie-id', HH = 'hh-1';
const TODAY = '2026-12-29'; // a Tuesday
type Row = Record<string, any>;

/** A tiny stand-in for the database client: enough of the query builder for the connector's reads and its two writes. */
function fakeDb(tables: Record<string, Row[]>, caller = JOE) {
  const table = (n: string) => (tables[n] ??= []);
  const from = (name: string) => {
    const filters: ((r: Row) => boolean)[] = [];
    let op: 'select' | 'insert' | 'upsert' = 'select';
    let payload: Row | null = null; let conflict: string[] = []; let one = false; let window: [number, number] | null = null;
    const run = () => {
      if (op === 'insert') {
        if (name === 'home_list_items' && payload!.source === 'claude' && table(name).some(r => r.source === 'claude' && r.user_id === payload!.user_id && r.due_date === payload!.due_date && r.text.trim().toLowerCase() === payload!.text.trim().toLowerCase()))
          return { data: null, error: { code: '23505', message: 'duplicate' } };
        const row = { id: `${name}-${table(name).length + 1}`, completed: false, ...payload };
        table(name).push(row);
        return { data: one ? row : [row], error: null };
      }
      if (op === 'upsert') {
        const hit = table(name).find(r => conflict.every(k => r[k] === payload![k]));
        if (hit) Object.assign(hit, payload); else table(name).push({ id: `${name}-${table(name).length + 1}`, ...payload });
        return { data: null, error: null };
      }
      let out = table(name).filter(r => filters.every(f => f(r)));
      if (window) out = out.slice(window[0], window[1] + 1);
      return { data: one ? out[0] ?? null : out, error: null };
    };
    const q: any = {
      select: () => q, order: () => q, limit: () => q,
      eq: (k: string, v: unknown) => { filters.push(r => r[k] === v); return q; },
      gte: (k: string, v: any) => { filters.push(r => r[k] >= v); return q; },
      lte: (k: string, v: any) => { filters.push(r => r[k] <= v); return q; },
      or: (expr: string) => { const id = /user_id\.eq\.([^,]+)/.exec(expr)![1]; filters.push(r => r.user_id === id || r.user_id === null); return q; },
      range: (a: number, b: number) => { window = [a, b]; return q; },
      insert: (p: Row) => { op = 'insert'; payload = p; return q; },
      upsert: (p: Row, o: { onConflict: string }) => { op = 'upsert'; payload = p; conflict = o.onConflict.split(','); return q; },
      single: () => { one = true; return q; }, maybeSingle: () => { one = true; return q; },
      then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => Promise.resolve(run()).then(res, rej),
    };
    return q;
  };
  const rpc = async (fn: string, args: Row) => {
    if (fn === 'claude_begin_call') {
      const on = table('claude_connections').some(c => c.user_id === caller && c.enabled);
      if (on) table('claude_tool_calls').push({ user_id: caller, tool_name: args._tool });
      return { data: on, error: null };
    }
    if (fn === 'set_brief_focus_done') {
      // Same rule as the database function: only the caller's own brief, only a title that is on it.
      const b = table('morning_briefs').find(r => r.user_id === caller && r.brief_date === args._brief_date);
      const key = focusKey(args._title);
      if (!b || !(b.focus ?? []).some((f: Row) => focusKey(f.title) === key)) return { data: false, error: null };
      b.focus_done = { ...(b.focus_done ?? {}) };
      if (args._done) b.focus_done[key] = '2026-12-29T14:00:00Z'; else delete b.focus_done[key];
      return { data: true, error: null };
    }
    if (fn === 'compute_remind_at') return { data: `${args._due_date}T${args._due_time}:00-05:00`, error: null };
    return { data: null, error: { message: 'unknown' } };
  };
  return { from, rpc, tables };
}

const seed = () => ({
  profiles: [{ user_id: JOE, display_name: 'Joe', household_id: HH }, { user_id: KATIE, display_name: 'Katie', household_id: HH }],
  households: [{ id: HH, active_month: '2026-12' }],
  claude_connections: [{ user_id: JOE, enabled: true }],
  habit_definitions: [
    { id: 'h-hydrate', user_id: JOE, name: 'Hydrate', kind: 'yes_no', target: 5, period: 'week', section: 'daily', sort_order: 4, active: true, start_date: '2026-12-29' },
    { id: 'h-note', user_id: JOE, name: 'Handwritten note', kind: 'note_log', target: 1, period: 'month', section: 'occasional', sort_order: 9, active: true, start_date: '2026-12-01' },
    { id: 'h-workout', user_id: JOE, name: 'Workouts', kind: 'workout_log', target: 6, sub_target: 4, period: 'week', section: 'daily', sort_order: 10, active: true, start_date: '2026-11-26' },
    { id: 'h-katie', user_id: KATIE, name: 'Katie walk', kind: 'yes_no', target: 3, period: 'week', section: 'daily', sort_order: 1, active: true, start_date: '2026-12-01' },
  ],
  habit_logs: [
    { user_id: JOE, habit_id: 'h-hydrate', log_date: '2026-12-27', value: 1 }, { user_id: JOE, habit_id: 'h-hydrate', log_date: '2026-12-28', value: 1 },
    { user_id: KATIE, habit_id: 'h-katie', log_date: '2026-12-28', value: 1 },
  ],
  habit_workout_entries: [
    { id: 'w1', user_id: JOE, habit_id: 'h-workout', entry_date: '2026-12-27', workout_type: 'weightlifting', note: null },
    { id: 'w2', user_id: JOE, habit_id: 'h-workout', entry_date: '2026-12-28', workout_type: 'weightlifting', note: null },
    { id: 'w3', user_id: JOE, habit_id: 'h-workout', entry_date: '2026-12-28', workout_type: 'golf', note: null },
    { id: 'w4', user_id: KATIE, habit_id: 'h-katie', entry_date: '2026-12-28', workout_type: 'jog', note: null },
  ],
  habit_note_entries: [
    { id: 'n1', user_id: JOE, habit_id: 'h-note', entry_date: '2026-12-05', recipient: 'Dad' },
    { id: 'n2', user_id: JOE, habit_id: 'h-note', entry_date: '2026-12-20', recipient: 'Clete' },
  ],
  retreat_goals: [
    { id: 'g1', retreat_year: 2026, horizon: '2027', category: 'Family', text: 'Take two trips', sort_order: 1, result: null, tracking_type: 'count', target: 2, linked_metric: null, linked_line_item_id: null, habit_id: null, progress: { count: 2 } },
    { id: 'g2', retreat_year: 2026, horizon: 'Every Year', category: 'Health', text: 'Katie walks', sort_order: 2, result: null, tracking_type: 'habit', target: 3, linked_metric: null, linked_line_item_id: null, habit_id: 'h-katie', progress: {} },
    { id: 'g0', retreat_year: 2025, horizon: '2026', category: 'Old', text: 'Old goal', sort_order: 1, result: 'hit', tracking_type: null, target: null, linked_metric: null, linked_line_item_id: null, habit_id: null, progress: {} },
  ],
  giving_entries: [], giving_recurring: [], advisor_monthly: [], nw_line_items: [], nw_snapshots: [], nw_values: [],
  budget_categories: [
    { household_id: HH, slug: 'j-misc', name: 'Joe Misc', budgeted: 200, start_month: null, end_month: null },
    { household_id: HH, slug: 'k-misc', name: 'Katie Misc', budgeted: 200, start_month: null, end_month: null },
    { household_id: HH, slug: 'groceries', name: 'Groceries', budgeted: 800, start_month: null, end_month: null },
    { household_id: HH, slug: 'gifts', name: 'Gifts', budgeted: 100, start_month: null, end_month: null },
  ],
  fixed_expenses: [{ household_id: HH, slug: 'mortgage', name: 'Mortgage', amount: 2000, start_month: null, end_month: null }],
  budget_amount_overrides: [{ household_id: HH, kind: 'category', slug: 'groceries', month: '2026-12', amount: 900 }],
  budget_transfers: [{ household_id: HH, date: '2026-12-10', from_category_slug: 'groceries', to_category_slug: 'gifts', amount: 50 }],
  transactions: [
    { household_id: HH, budget_month: '2026-12', category_slug: 'j-misc', amount: 80, transaction_type: 'expense', is_transfer_to_savings: false, account: 'chk', description: 'Hardware' },
    { household_id: HH, budget_month: '2026-12', category_slug: 'gifts', amount: 400, transaction_type: 'expense', is_transfer_to_savings: false, account: 'chk', description: 'Presents' },
    { household_id: HH, budget_month: '2026-12', category_slug: 'unassigned', amount: 12, transaction_type: 'expense', is_transfer_to_savings: false, account: 'chk', description: 'Mystery' },
    { household_id: HH, budget_month: '2026-12', category_slug: 'unassigned', amount: 3000, transaction_type: 'income', is_transfer_to_savings: false, account: 'chk', description: 'Paycheck' },
    { household_id: HH, budget_month: '2026-11', category_slug: 'j-misc', amount: 999, transaction_type: 'expense', is_transfer_to_savings: false, account: 'chk', description: 'Last month' },
  ],
  plaid_accounts: [], plaid_cardholders: [],
  home_list_items: [
    { id: 't1', list_type: 'todo', completed: false, user_id: JOE, text: 'Call the bank', due_date: '2026-12-27', due_time: null, notes: null, source: null },
    { id: 't2', list_type: 'todo', completed: false, user_id: null, text: 'Trash out', due_date: TODAY, due_time: '18:00:00', notes: null, source: null },
    { id: 't3', list_type: 'todo', completed: false, user_id: JOE, text: 'Oil change', due_date: '2027-01-02', due_time: null, notes: null, source: 'claude' },
    { id: 't4', list_type: 'todo', completed: false, user_id: KATIE, text: 'Katie private errand', due_date: TODAY, due_time: null, notes: null, source: null },
    { id: 't5', list_type: 'todo', completed: false, user_id: JOE, text: 'Far away', due_date: '2027-03-01', due_time: null, notes: null, source: null },
  ],
  household_calendars: [
    { id: 'c-joe', label: 'Joe', owner_user_id: JOE, read_only: false, google_calendar_id: 'x' },
    { id: 'c-work', label: 'Work', owner_user_id: JOE, read_only: true, google_calendar_id: null },
    { id: 'c-katie', label: 'Katie', owner_user_id: KATIE, read_only: false, google_calendar_id: 'y' },
  ],
  // Joe has switched Katie's calendar on for his own Home; it still must not leave through the connector.
  user_home_layouts: [{ user_id: JOE, calendar_visibility: { 'c-katie': true } }],
  morning_briefs: [], todo_reminders: [], claude_tool_calls: [],
});

const events: CalendarEvent[] = [
  { title: 'Dentist', start: '2026-12-29T09:30', end: '2026-12-29T10:15', allDay: false, calendarId: 'c-joe', calendar: 'Joe' },
  { title: 'Client review', start: '2026-12-30T14:00', end: '2026-12-30T15:00', allDay: false, calendarId: 'c-work', calendar: 'Work' },
  { title: 'Katie hair', start: '2026-12-30T11:00', end: null, allDay: false, calendarId: 'c-katie', calendar: 'Katie' },
];
const loadEvents = async () => events.map(e => ({ ...e, location: 'secret place', description: 'secret notes' }) as CalendarEvent);

describe('who may use the connection', () => {
  it('rejects a caller with no connection (Katie) and a switched-off connection, and logs nothing', async () => {
    const katie = fakeDb(seed(), KATIE);
    await expect(beginCall(katie, 'get_overview')).rejects.toThrow(OFF_MESSAGE);
    const off = fakeDb({ ...seed(), claude_connections: [{ user_id: JOE, enabled: false }] });
    await expect(beginCall(off, 'get_overview')).rejects.toThrow(OFF_MESSAGE);
    expect(katie.tables.claude_tool_calls).toHaveLength(0);
    expect(off.tables.claude_tool_calls).toHaveLength(0);
  });
  it('logs each tool call by name when the connection is on', async () => {
    const db = fakeDb(seed());
    await beginCall(db, 'get_goals');
    expect(db.tables.claude_tool_calls).toEqual([{ user_id: JOE, tool_name: 'get_goals' }]);
  });
});

describe('read tools', () => {
  it('goals: week and month counts, note names, 2717 status, and nothing from Katie', async () => {
    const g = await goalsSection(fakeDb(seed()), JOE, TODAY);
    expect(g.daily_and_monthly.map(x => x.summary)).toEqual(['Hydrate 2/5 this week', 'Handwritten note 2/1 this month (Dad, Clete)', 'Workouts 3/6, Lifts 2/4, this week: Weightlifting 2, Golf 1']);
    expect(g.daily_and_monthly[2]).toMatchObject({ target: 6, done: 3, lifts: 2, lifts_target: 4, met: false, types: [{ type: 'Weightlifting', count: 2 }, { type: 'Golf', count: 1 }] });
    expect(g.daily_and_monthly[1]).toMatchObject({ met: true, names: ['Dad', 'Clete'] });
    expect(g.goals_2717).toEqual([
      { goal: 'Take two trips', horizon: '2027', category: 'Family', status: 'hit', progress: '2 of 2' },
      { goal: 'Katie walks', horizon: 'Every Year', category: 'Health', status: 'not_tracked', progress: null },
    ]);
    expect(JSON.stringify(g)).not.toContain('Katie walk ');
  });
  it("budget: Joe's groups with amounts left or over, Fixed left to pay, unassigned count, and no transactions", async () => {
    const b = await budgetSection(fakeDb(seed()), JOE);
    expect(b.month).toBe('2026-12');
    expect(b.groups.map(x => x.name)).toEqual(['Joe', 'Household']);
    expect(b.groups[0]).toEqual({ name: 'Joe', left: 120, over: false, categories: [{ name: 'Joe Misc', left: 120, over: false }] });
    // Groceries 900 (this month's amount) - 50 moved out; Gifts 100 + 50 moved in - 400 spent.
    expect(b.groups[1].categories).toEqual([{ name: 'Groceries', left: 850, over: false }, { name: 'Gifts', left: -250, over: true }]);
    expect(b.fixed).toEqual({ left_to_pay: 2000, bills: [{ name: 'Mortgage', left: 2000 }] });
    expect(b.unassigned_count).toBe(1);
    const text = JSON.stringify(b);
    for (const secret of ['Hardware', 'Presents', 'Paycheck', 'chk', 'Katie']) expect(text).not.toContain(secret);
  });
  it("to dos: overdue, today and the next 7 days for Joe and Family only", async () => {
    const t = await todosSection(fakeDb(seed()), JOE, TODAY);
    expect(t.overdue.map(x => x.text)).toEqual(['Call the bank']);
    expect(t.due_today).toEqual([{ text: 'Trash out', due_date: TODAY, due_time: '18:00', owner: 'Family', notes: null, from_claude: false }]);
    expect(t.upcoming).toEqual([{ text: 'Oil change', due_date: '2027-01-02', due_time: null, owner: 'Joe', notes: null, from_claude: true }]);
    expect(JSON.stringify(t)).not.toContain('Katie private errand');
    const wide = await todosSection(fakeDb(seed()), JOE, TODAY, { from: '2027-02-01', to: '2027-03-31' });
    expect(wide.upcoming.map(x => x.text)).toEqual(['Far away']);
  });
  it("calendar: titles and times only, including the view-only work calendar, never Katie's", async () => {
    const c = await calendarSection(fakeDb(seed()), JOE, TODAY, loadEvents);
    expect(c).toEqual({ from: TODAY, to: '2027-01-05', events: [
      { date: '2026-12-29', all_day: false, start: '09:30', end: '10:15', title: 'Dentist', calendar: 'Joe', view_only: false },
      { date: '2026-12-30', all_day: false, start: '14:00', end: '15:00', title: 'Client review', calendar: 'Work', view_only: true },
    ] });
    const down = await calendarSection(fakeDb(seed()), JOE, TODAY, async () => { throw new Error('down'); });
    expect(down.events).toEqual([]);
    expect(down.note).toBeTruthy();
  });
  it('overview: one compact summary with every section', async () => {
    const o = await overviewSection(fakeDb(seed()), JOE, loadEvents, TODAY);
    expect(Object.keys(o)).toEqual(['today', 'time_zone', 'goals', 'budget', 'todos', 'calendar']);
    expect(o.goals.daily_and_monthly[0]).toBe('Hydrate 2/5 this week');
    expect(o.goals.daily_and_monthly).toContain('Workouts 3/6, Lifts 2/4, this week: Weightlifting 2, Golf 1');
    expect(o.budget.groups).toEqual(['Joe: $120.00 left', 'Household: $600.00 left']);
    expect(o.budget.fixed_left_to_pay).toBe('$2,000.00');
    expect(o.todos.due_today).toEqual(['Trash out (2026-12-29 18:00)']);
    expect(o.calendar.events[0]).toBe('2026-12-29 09:30: Dentist [Joe]');
    expect(JSON.stringify(o)).not.toMatch(/Katie hair|Katie private/);
  });
});

describe('write tools', () => {
  it('post_brief keeps one brief per day and replaces it when posted again', async () => {
    const db = fakeDb(seed());
    expect(await postBrief(db, JOE, { date: TODAY, title: 'Tuesday', body: 'First version' })).toMatchObject({ saved: true, replaced: false, date: TODAY });
    expect(await postBrief(db, JOE, { date: TODAY, title: 'Tuesday, updated', body: 'Second version' })).toMatchObject({ saved: true, replaced: true, date: TODAY });
    expect(db.tables.morning_briefs).toHaveLength(1);
    expect(db.tables.morning_briefs[0]).toMatchObject({ user_id: JOE, household_id: HH, brief_date: TODAY, title: 'Tuesday, updated', body: 'Second version' });
    await expect(postBrief(db, JOE, { date: TODAY, title: 'Too long', body: 'x'.repeat(4001) })).rejects.toThrow(/4,000/);
  });
  it('post_brief accepts the structured fields and stores them cleaned up', async () => {
    const db = fakeDb(seed());
    const r = await postBrief(db, JOE, {
      date: TODAY, title: ' Tuesday ', summary: 'Quiet day. Two calls.',
      focus: [{ title: 'Call Clete', note: 'About the trip' }, { title: 'Review Q4 plan' }, { title: 'Write Dad' }],
      news: [{ headline: 'Fed holds rates', why: 'Client questions likely', source: 'WSJ', url: 'https://www.wsj.com/a' }],
    }, new Date('2026-12-29T10:21:00Z'));
    expect(r).toEqual({ saved: true, replaced: false, date: TODAY, focus_count: 3, news_count: 1 });
    expect(db.tables.morning_briefs[0]).toMatchObject({
      user_id: JOE, household_id: HH, brief_date: TODAY, title: 'Tuesday', summary: 'Quiet day. Two calls.', body: '',
      focus: [{ title: 'Call Clete', note: 'About the trip' }, { title: 'Review Q4 plan' }, { title: 'Write Dad' }],
      news: [{ headline: 'Fed holds rates', why: 'Client questions likely', source: 'WSJ', url: 'https://www.wsj.com/a' }],
      posted_at: '2026-12-29T10:21:00.000Z',
    });
  });
  it('post_brief refuses fields that are out of bounds, and saves nothing', async () => {
    const db = fakeDb(seed());
    const base = { date: TODAY, title: 'Tuesday' };
    const item = { headline: 'H', why: 'W', source: 'S', url: 'https://example.com' };
    await expect(postBrief(db, JOE, base)).rejects.toThrow(/at least one/);
    await expect(postBrief(db, JOE, { ...base, focus: Array.from({ length: 8 }, (_, i) => ({ title: `Item ${i}` })) })).rejects.toThrow(/up to 7/);
    await expect(postBrief(db, JOE, { ...base, news: Array.from({ length: 13 }, () => item) })).rejects.toThrow(/up to 12/);
    await expect(postBrief(db, JOE, { ...base, news: [{ ...item, category: 'x'.repeat(31) }] })).rejects.toThrow(/news\[0\]\.category/);
    await expect(postBrief(db, JOE, { ...base, focus: [{ title: '  ' }] })).rejects.toThrow(/focus\[0\]\.title/);
    await expect(postBrief(db, JOE, { ...base, focus: [{ title: 'Call Clete' }, { title: 'call clete ' }] })).rejects.toThrow(/repeats/);
    await expect(postBrief(db, JOE, { ...base, news: [{ ...item, why: '' }] })).rejects.toThrow(/news\[0\]\.why/);
    for (const url of ['javascript:alert(1)', 'ftp://example.com/x', 'example.com/story', 'data:text/html,hi', ''])
      await expect(postBrief(db, JOE, { ...base, news: [{ ...item, url }] })).rejects.toThrow(/http or https/);
    await expect(postBrief(db, JOE, { ...base, summary: 'x'.repeat(401) })).rejects.toThrow(/summary/);
    await expect(postBrief(db, JOE, { ...base, date: '2026-13-45', body: 'x' })).rejects.toThrow(/date/);
    expect(db.tables.morning_briefs).toHaveLength(0);
  });
  it('an older body-only brief still saves and reads back as a brief with no focus or news', async () => {
    const db = fakeDb(seed());
    await postBrief(db, JOE, { date: TODAY, title: 'Tuesday', body: 'Plain **text** brief' });
    const b = normalizeBrief(db.tables.morning_briefs[0]);
    expect(b).toMatchObject({ title: 'Tuesday', body: 'Plain **text** brief', summary: null, focus: [], news: [] });
    // A row saved before the structured fields existed (no such columns in a cached copy) reads the same way.
    expect(normalizeBrief({ id: 'old', brief_date: '2026-12-28', title: 'Monday', body: 'Old body' })).toMatchObject({ body: 'Old body', focus: [], news: [], focus_done: {} });
  });
  it('a focus check-off shows in get_focus_history and survives the brief being posted again', async () => {
    const db = fakeDb(seed());
    await postBrief(db, JOE, { date: '2026-12-28', title: 'Monday', focus: [{ title: 'Send invoices' }] });
    await postBrief(db, JOE, { date: TODAY, title: 'Tuesday', focus: [{ title: 'Call Clete', note: 'Trip' }, { title: 'Review Q4 plan' }] });
    expect((await db.rpc('set_brief_focus_done', { _brief_date: TODAY, _title: 'Call Clete', _done: true })).data).toBe(true);
    expect((await db.rpc('set_brief_focus_done', { _brief_date: TODAY, _title: 'Not on the list', _done: true })).data).toBe(false);
    const h = await focusHistory(db, JOE, TODAY);
    expect(h.days.map(d => d.date)).toEqual([TODAY, '2026-12-28']);
    expect(h.days[0].focus).toEqual([
      { title: 'Call Clete', note: 'Trip', done: true, done_at: '2026-12-29T14:00:00Z' },
      { title: 'Review Q4 plan', note: null, done: false, done_at: null },
    ]);
    expect(h.days[1].focus).toEqual([{ title: 'Send invoices', note: null, done: false, done_at: null }]);
    // Posting the day again keeps the check-off for an unchanged title and drops it for a removed one.
    await postBrief(db, JOE, { date: TODAY, title: 'Tuesday v2', focus: [{ title: 'Call Clete' }, { title: 'New thing' }] });
    expect((await focusHistory(db, JOE, TODAY, 1)).days).toEqual([{ date: TODAY, title: 'Tuesday v2', focus: [
      { title: 'Call Clete', note: null, done: true, done_at: '2026-12-29T14:00:00Z' }, { title: 'New thing', note: null, done: false, done_at: null },
    ] }]);
  });
  it('post_brief takes up to 12 news items and an optional category on each', async () => {
    const db = fakeDb(seed());
    const item = { headline: 'H', why: 'W', source: 'S', url: 'https://example.com/' };
    const news = Array.from({ length: 12 }, (_, i) => ({ ...item, headline: `Story ${i}`, ...(i < 2 ? { category: ' Markets ' } : {}) }));
    expect(await postBrief(db, JOE, { date: TODAY, title: 'Tuesday', news })).toMatchObject({ saved: true, news_count: 12 });
    const saved = db.tables.morning_briefs[0].news;
    expect(saved).toHaveLength(12);
    expect(saved[0]).toEqual({ ...item, headline: 'Story 0', category: 'Markets' });
    expect(saved[5]).toEqual({ ...item, headline: 'Story 5' }); // no category stays without one
  });
  it('get_recent_briefs returns titles, focus with done status and news headlines with category, newest first, Joe only', async () => {
    const item = { why: 'W', source: 'S', url: 'https://example.com/' };
    const db = fakeDb({ ...seed(), morning_briefs: [{ id: 'k', user_id: KATIE, brief_date: TODAY, title: 'Katie day', body: '', focus: [{ title: 'Katie item' }], news: [], focus_done: {} }] });
    await postBrief(db, JOE, { date: '2026-12-10', title: 'Too old', body: 'x' });
    await postBrief(db, JOE, { date: '2026-12-28', title: 'Monday', body: 'Old text', focus: [{ title: 'Send invoices' }] });
    await postBrief(db, JOE, { date: TODAY, title: 'Tuesday', body: 'Long text', focus: [{ title: 'Call Clete', note: 'Trip' }, { title: 'Review Q4 plan' }],
      news: [{ ...item, headline: 'Fed holds rates', category: 'Markets' }, { ...item, headline: 'Plain story' }] });
    await db.rpc('set_brief_focus_done', { _brief_date: TODAY, _title: 'Call Clete', _done: true });
    const r = await recentBriefs(db, JOE, TODAY);
    expect(r).toMatchObject({ today: TODAY, from: '2026-12-23', to: TODAY });
    expect(r.days).toEqual([
      { date: TODAY, title: 'Tuesday', focus: [{ title: 'Call Clete', done: true }, { title: 'Review Q4 plan', done: false }],
        news: [{ headline: 'Fed holds rates', category: 'Markets' }, { headline: 'Plain story', category: null }] },
      { date: '2026-12-28', title: 'Monday', focus: [{ title: 'Send invoices', done: false }], news: [] },
    ]);
    expect((await recentBriefs(db, JOE, TODAY, 1)).days.map(d => d.date)).toEqual([TODAY]);
    // Never more than 14 days, whatever is asked for.
    expect((await recentBriefs(db, JOE, TODAY, 60)).from).toBe('2026-12-16');
  });
  it("get_focus_history only ever returns the caller's own briefs", async () => {
    const db = fakeDb({ ...seed(), morning_briefs: [{ id: 'k', user_id: KATIE, brief_date: TODAY, title: 'Katie day', body: '', focus: [{ title: 'Katie item' }], focus_done: {} }] });
    expect((await focusHistory(db, JOE, TODAY)).days).toEqual([]);
  });
  it('add_reminder creates a Joe-owned to do tagged from Claude, with a reminder when a time is given', async () => {
    const db = fakeDb(seed());
    const now = new Date('2026-12-29T15:00:00Z');
    const r = await addReminder(db, JOE, { text: 'Call Clete', due_date: '2026-12-30', due_time: '09:00', notes: 'About the trip' }, now);
    expect(r).toMatchObject({ created: true, duplicate: false, reminder: true });
    const todo = db.tables.home_list_items.at(-1)!;
    expect(todo).toMatchObject({ user_id: JOE, created_by: JOE, household_id: HH, list_type: 'todo', text: 'Call Clete', due_date: '2026-12-30', due_time: '09:00', notes: 'About the trip', source: 'claude' });
    expect(db.tables.todo_reminders).toEqual([{ id: 'todo_reminders-1', completed: false, todo_id: todo.id, user_id: JOE, rule: { kind: 'at' }, remind_at: '2026-12-30T09:00:00-05:00' }]);
  });
  it('add_reminder never adds the same text for the same date twice, and sets no reminder without a time', async () => {
    const db = fakeDb(seed());
    const now = new Date('2026-12-29T15:00:00Z');
    const before = db.tables.home_list_items.length;
    expect((await addReminder(db, JOE, { text: 'Buy stamps', due_date: '2026-12-31' }, now))).toMatchObject({ created: true, reminder: false });
    expect((await addReminder(db, JOE, { text: '  buy STAMPS ', due_date: '2026-12-31' }, now))).toMatchObject({ created: false, duplicate: true });
    expect(db.tables.home_list_items).toHaveLength(before + 1);
    expect(db.tables.todo_reminders).toHaveLength(0);
    await expect(addReminder(db, JOE, { text: 'Yesterday', due_date: '2026-12-28' }, now)).rejects.toThrow(/past/);
  });
});

describe('6:00 morning push', () => {
  const summary = { title: 'Good morning, Joe', body: 'Today: nothing on the calendar\nTo dos: none due\nBudget: all caught up' };
  it('uses the title plus the summary, or the first focus item when there is no summary, and opens the Today tab', () => {
    const focus = [{ title: 'Call **Clete**', note: 'Trip' }, { title: 'Second' }];
    expect(pickMorningPush({ title: 'Tuesday brief', summary: 'Quiet day. Two calls.', focus, body: '' }, summary)).toEqual({ title: 'Tuesday brief', body: 'Quiet day. Two calls.', url: '/?brief=1' });
    expect(pickMorningPush({ title: 'Tuesday brief', summary: null, focus, body: '' }, summary)).toEqual({ title: 'Tuesday brief', body: 'Call Clete', url: '/?brief=1' });
    // A brief with nothing to show does not swallow the push: the usual summary goes out.
    expect(pickMorningPush({ title: 'Empty', summary: null, focus: [], body: '' }, null)).toBeNull();
  });
  it("uses an older text-only brief's title and first two lines", () => {
    const push = pickMorningPush({ title: 'Tuesday brief', body: '## Focus\n\n- **Hydrate** is 2/5\n- Call Clete\n- More' }, summary);
    expect(push).toEqual({ title: 'Tuesday brief', body: 'Focus\nHydrate is 2/5', url: '/?brief=1' });
    expect(briefPush({ title: 'T', body: 'x'.repeat(500) }).body.length).toBeLessThanOrEqual(180);
  });
  it('falls back to the usual summary, unchanged, when there is no brief (Katie always)', () => {
    expect(pickMorningPush(null, summary)).toEqual({ ...summary, url: '/' });
    expect(pickMorningPush(undefined, summary)).toEqual({ ...summary, url: '/' });
  });
});
