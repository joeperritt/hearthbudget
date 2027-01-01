/**
 * What the Claude connection can read and write. Every function takes a database client that acts
 * as the signed-in caller (the app's access rules apply) and that caller's user id; nothing here
 * accepts a user id from tool input.
 */
import { ToolError } from "@lovable.dev/mcp-js";
import { HabitDef, HabitLog, NoteEntry, WorkoutEntry, addDays, monthCount, monthNotes, notesAsLogs, nyToday, weekCount, workoutSummary, workoutWeek, workoutsAsLogs } from "@/lib/habits";
import { TrackedGoal, goalProgress } from "@/lib/goalTracking";
import { GivingEntry, RecurringItem, givingByMonth } from "@/lib/giving";
import { NwLineItem, computeTotals } from "@/lib/netWorth";
import { buildBucketGroups, buildFixedGroup, BucketGroup } from "@/lib/myBuckets";
import { needsAssignment } from "@/lib/needsAssignment";
import { focusDoneAt, focusKey, normalizeBrief, safeUrl } from "@/lib/brief";
import { HomeCalendar, isCalendarVisible, parseCalendarVisibility } from "@/lib/homeCalendars";
import { CC_PAYMENT_CATEGORY, DEPOSIT_CATEGORY, INCOME_CATEGORY, PRIOR_MONTH_CATEGORY, TRANSFER_CATEGORY, USER_IGNORE_CATEGORY } from "@/types/budget";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = any;
export const OFF_MESSAGE = "The Claude connection is turned off in Perritt. Joe can turn it on under More > Claude connection.";
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

async function rows<T = Record<string, unknown>>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await query;
  if (error) throw new ToolError("Perritt couldn't load that right now.");
  return (data as T[] | null) ?? [];
}

/** Reads every row of a query, a page at a time. */
async function allRows<T = Record<string, unknown>>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < 50000; from += 1000) {
    const batch = await rows<T>(page(from, from + 999));
    out.push(...batch);
    if (batch.length < 1000) break;
  }
  return out;
}

/** Records the call and confirms the caller's Claude connection is on. Everything stops here when it is not. */
export async function beginCall(db: Db, tool: string) {
  const { data, error } = await db.rpc("claude_begin_call", { _tool: tool });
  if (error || data !== true) throw new ToolError(OFF_MESSAGE);
}

async function profileOf(db: Db, userId: string) {
  const list = await rows<{ display_name: string; household_id: string }>(db.from("profiles").select("display_name, household_id").eq("user_id", userId));
  if (!list.length) throw new ToolError("No Perritt profile for this sign-in.");
  return { name: list[0].display_name.trim().split(/\s+/)[0], householdId: list[0].household_id };
}

const money = (n: number) => `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ---------- Goals ----------

export async function goalsSection(db: Db, userId: string, today: string) {
  const yearStart = `${today.slice(0, 4)}-01-01`;
  const [habits, dayLogs, notes, workouts] = await Promise.all([
    rows<HabitDef>(db.from("habit_definitions").select("id,user_id,name,kind,target,sub_target,period,section,sort_order,active,start_date").eq("user_id", userId).eq("active", true).order("sort_order")),
    allRows<HabitLog>((f, t) => db.from("habit_logs").select("habit_id,log_date,value").eq("user_id", userId).gte("log_date", yearStart).order("log_date").order("habit_id").range(f, t)),
    allRows<NoteEntry>((f, t) => db.from("habit_note_entries").select("id,habit_id,entry_date,recipient").eq("user_id", userId).gte("entry_date", yearStart).order("entry_date").order("id").range(f, t)),
    allRows<WorkoutEntry>((f, t) => db.from("habit_workout_entries").select("id,habit_id,entry_date,workout_type,note").eq("user_id", userId).gte("entry_date", yearStart).order("entry_date").order("id").range(f, t)),
  ]);
  const logs = [...dayLogs, ...notesAsLogs(notes), ...workoutsAsLogs(workouts)];
  const daily = habits.map(h => {
    if (h.kind === "workout_log") {
      // Two targets: every workout counts toward the total, Weightlifting also toward Lifts; met only when both are.
      const w = workoutWeek(h, logs, workouts, today);
      return {
        name: h.name, section: h.section, period: h.period, target: w.target, done: w.total, met: w.met,
        names: [] as string[], lifts: w.lifts, lifts_target: w.liftTarget, types: w.byType.map(t => ({ type: t.label, count: t.count })),
        summary: `${workoutSummary(w, ", ")}${w.byType.length ? `, this week: ${w.byType.map(t => `${t.label} ${t.count}`).join(", ")}` : " this week"}`,
      };
    }
    const done = h.period === "week" ? weekCount(logs, h.id, today) : monthCount(logs, h.id, today);
    const names = h.kind === "note_log" ? monthNotes(notes, h.id, today).map(e => e.recipient) : [];
    return {
      name: h.name, section: h.section, period: h.period, target: Number(h.target), done, met: done >= Number(h.target),
      names,
      summary: `${h.name} ${done}/${h.target} this ${h.period}${names.length ? ` (${names.join(", ")})` : ""}`,
    };
  });

  // 2717 goals: the current set, with the same status the 2717 Goals page shows.
  const [goals, giving, recurring, advisor, items, snaps, vals] = await Promise.all([
    rows<TrackedGoal & { id: string; retreat_year: number; category: string; text: string; sort_order: number; result: string | null }>(db.from("retreat_goals").select("*").order("sort_order")),
    allRows<GivingEntry>((f, t) => db.from("giving_entries").select("*").order("gift_date").order("id").range(f, t)),
    rows<RecurringItem>(db.from("giving_recurring").select("*").order("sort_order")),
    rows<{ month: string; aum: number | null; nna: number | null }>(db.from("advisor_monthly").select("*").order("month")),
    rows<NwLineItem>(db.from("nw_line_items").select("*").order("sort_order")),
    rows<{ id: string; snapshot_month: string }>(db.from("nw_snapshots").select("id, snapshot_month").order("snapshot_month")),
    allRows<{ snapshot_id: string; line_item_id: string; amount: number }>((f, t) => db.from("nw_values").select("snapshot_id, line_item_id, amount").order("id").range(f, t)),
  ]);
  const latest = snaps[snaps.length - 1];
  const values: Record<string, number> = {};
  if (latest) for (const v of vals) if (v.snapshot_id === latest.id) values[v.line_item_id] = Number(v.amount);
  const totals = latest ? computeTotals(items.filter(i => i.active || values[i.id] != null), values) : null;
  const ctx = {
    today, habits, logs, givingByMonth: givingByMonth(giving), recurring,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    advisor: advisor as any,
    latestLineItem: (id: string) => (latest ? values[id] ?? 0 : null),
    latestNetWorth: totals?.netWorth ?? null, latestNetWorthEx: totals?.netWorthExBusiness ?? null,
  };
  const mine = new Set(habits.map(h => h.id));
  const currentYear = Math.max(0, ...goals.map(g => g.retreat_year));
  const retreat = goals.filter(g => g.retreat_year === currentYear && !g.result).map(g => {
    // A goal tied to a habit that isn't the caller's own reports no progress, so nobody else's habit data leaves the app.
    const linked = [g.habit_id, g.progress?.extra_habit_id].filter(Boolean) as string[];
    const p = linked.some(id => !mine.has(id)) ? null : goalProgress(g, ctx);
    return { goal: g.text, horizon: g.horizon, category: g.category, status: p ? p.status : "not_tracked", progress: p ? p.label : null };
  });
  return { as_of: today, daily_and_monthly: daily, goals_2717: retreat };
}

// ---------- Budget (summaries only) ----------

type Tx = { category_slug: string; amount: number; transaction_type: string; is_transfer_to_savings: boolean; account: string; description: string };
const IGNORED = new Set([INCOME_CATEGORY, DEPOSIT_CATEGORY, TRANSFER_CATEGORY, CC_PAYMENT_CATEGORY, USER_IGNORE_CATEGORY, PRIOR_MONTH_CATEGORY]);
const NOT_SPENDING = new Set(["income", "deposit", "cc-payment", "transfer"]);

/** Spent per category for a month, matching the Budget pages (refunds and adjustments reduce it). */
export function spentByCategory(txs: Tx[]) {
  const map: Record<string, number> = {};
  for (const t of txs) {
    const amt = Number(t.amount);
    if (t.transaction_type === "expense" && !t.is_transfer_to_savings && !IGNORED.has(t.category_slug)) map[t.category_slug] = (map[t.category_slug] || 0) + amt;
    else if (t.transaction_type === "budget-adjustment") map[t.category_slug] = (map[t.category_slug] || 0) - amt;
    else if (t.transaction_type === "deposit" && ![DEPOSIT_CATEGORY, INCOME_CATEGORY, TRANSFER_CATEGORY, CC_PAYMENT_CATEGORY].includes(t.category_slug)) map[t.category_slug] = (map[t.category_slug] || 0) - Math.abs(amt);
  }
  return map;
}

const groupOut = (g: BucketGroup) => ({
  name: g.label, left: g.total, over: g.total < 0,
  categories: g.rows.map(r => ({ name: r.name, left: r.remaining, over: r.remaining < 0 })),
});

export async function budgetSection(db: Db, userId: string) {
  const { householdId } = await profileOf(db, userId);
  const hh = await rows<{ active_month: string }>(db.from("households").select("active_month").eq("id", householdId));
  const month = hh[0]?.active_month || nyToday().slice(0, 7);
  const [cats, fixed, overrides, transfers, txs, accounts, holders] = await Promise.all([
    rows<{ slug: string; name: string; budgeted: number; start_month: string | null; end_month: string | null }>(db.from("budget_categories").select("slug,name,budgeted,start_month,end_month").eq("household_id", householdId).order("sort_order")),
    rows<{ slug: string; name: string; amount: number; start_month: string | null; end_month: string | null }>(db.from("fixed_expenses").select("slug,name,amount,start_month,end_month").eq("household_id", householdId).order("sort_order")),
    rows<{ kind: string; slug: string; amount: number }>(db.from("budget_amount_overrides").select("kind,slug,amount").eq("household_id", householdId).eq("month", month)),
    rows<{ date: string; from_category_slug: string; to_category_slug: string; amount: number }>(db.from("budget_transfers").select("date,from_category_slug,to_category_slug,amount").eq("household_id", householdId)),
    allRows<Tx>((f, t) => db.from("transactions").select("category_slug,amount,transaction_type,is_transfer_to_savings,account,description").eq("household_id", householdId).eq("budget_month", month).order("id").range(f, t)),
    rows<{ id: string; account_category: string }>(db.from("plaid_accounts").select("id, account_category")),
    rows<{ plaid_account_id: string; slug: string }>(db.from("plaid_cardholders").select("plaid_account_id, slug")),
  ]);
  const inMonth = (i: { start_month: string | null; end_month: string | null }) => !(i.start_month && i.start_month > month) && !(i.end_month && i.end_month < month);
  const amountFor = (kind: string, slug: string, base: number) => {
    const o = overrides.find(x => x.kind === kind && x.slug === slug);
    return Number(o ? o.amount : base);
  };
  const categories = cats.filter(inMonth).map(c => ({ id: c.slug, name: c.name, budgeted: amountFor("category", c.slug, c.budgeted) }));
  const bills = fixed.filter(inMonth).map(f => ({ id: f.slug, name: f.name, budgeted: amountFor("fixed", f.slug, f.amount) }));
  const spent = spentByCategory(txs);
  const adjustments: Record<string, number> = {};
  for (const t of transfers) {
    if (!t.date.startsWith(month)) continue;
    adjustments[t.from_category_slug] = (adjustments[t.from_category_slug] || 0) - Number(t.amount);
    adjustments[t.to_category_slug] = (adjustments[t.to_category_slug] || 0) + Number(t.amount);
  }
  const cards = new Set(accounts.filter(a => a.account_category === "credit_card").map(a => a.id));
  const cardIds = new Set(holders.filter(h => cards.has(h.plaid_account_id)).map(h => h.slug));
  const unassigned = txs.filter(t => needsAssignment({ categoryId: t.category_slug, transactionType: t.transaction_type as never, account: t.account as never, description: t.description, isTransferToSavings: t.is_transfer_to_savings }, cardIds)).length;
  const groups = buildBucketGroups({ person: "joe", showOther: false, categories, fixed: bills, spent, adjustments });
  const fixedGroup = buildFixedGroup(bills, spent, adjustments);
  return {
    month,
    groups: groups.map(groupOut),
    fixed: { left_to_pay: fixedGroup.total, bills: fixedGroup.rows.map(r => ({ name: r.name, left: r.remaining })) },
    unassigned_count: unassigned,
  };
}

// ---------- To dos ----------

type TodoRow = { id: string; text: string; due_date: string | null; due_time: string | null; user_id: string | null; notes: string | null; source: string | null };

export async function todosSection(db: Db, userId: string, today: string, range?: { from?: string; to?: string }) {
  const { name } = await profileOf(db, userId);
  // Only the caller's own to dos and Family ones; the other person's are never read.
  const list = await rows<TodoRow>(db.from("home_list_items").select("id,text,due_date,due_time,user_id,notes,source")
    .eq("list_type", "todo").eq("completed", false).or(`user_id.eq.${userId},user_id.is.null`).order("due_date").order("due_time").limit(1000));
  const safe = list.filter(t => t.user_id === userId || t.user_id === null);
  const out = (t: TodoRow) => ({
    text: t.text, due_date: t.due_date, due_time: t.due_time ? t.due_time.slice(0, 5) : null,
    owner: t.user_id ? name : "Family", notes: t.notes, from_claude: t.source === "claude",
  });
  const from = range?.from ?? today;
  const to = range?.to ?? addDays(today, 7);
  return {
    today, from, to,
    overdue: safe.filter(t => t.due_date && t.due_date < today).map(out),
    due_today: safe.filter(t => t.due_date === today && today >= from && today <= to).map(out),
    upcoming: safe.filter(t => t.due_date && t.due_date > today && t.due_date >= from && t.due_date <= to).map(out),
    no_date_count: safe.filter(t => !t.due_date).length,
  };
}

// ---------- Calendar (titles and times only) ----------

export type CalendarEvent = { title: string; start: string; end: string | null; allDay: boolean; calendarId: string; calendar: string };
export type EventLoader = (from: string, to: string) => Promise<CalendarEvent[]>;

export async function calendarSection(db: Db, userId: string, today: string, loadEvents: EventLoader, range?: { from?: string; to?: string }) {
  const from = range?.from ?? today;
  const to = range?.to ?? addDays(today, 7);
  const [cals, layout] = await Promise.all([
    rows<HomeCalendar>(db.from("household_calendars").select("id,label,owner_user_id,read_only,google_calendar_id")),
    rows<{ calendar_visibility: unknown }>(db.from("user_home_layouts").select("calendar_visibility").eq("user_id", userId)),
  ]);
  const choices = parseCalendarVisibility(layout[0]?.calendar_visibility);
  // The caller's own and shared calendars that are switched on for them; never another person's calendar.
  const shown = new Map(cals.filter(c => (c.owner_user_id === null || c.owner_user_id === userId) && isCalendarVisible(c, userId, choices)).map(c => [c.id, c]));
  let events: CalendarEvent[] = [];
  let unavailable = false;
  try { events = await loadEvents(from, to); } catch { unavailable = true; }
  return {
    from, to, ...(unavailable ? { note: "The calendar could not be read just now." } : {}),
    events: events.filter(e => shown.has(e.calendarId)).map(e => ({
      date: e.start.slice(0, 10), all_day: e.allDay,
      start: e.allDay ? null : e.start.slice(11, 16), end: e.allDay || !e.end ? null : e.end.slice(11, 16),
      title: e.title, calendar: shown.get(e.calendarId)!.label, view_only: !!shown.get(e.calendarId)!.read_only,
    })),
  };
}

// ---------- Overview ----------

export async function overviewSection(db: Db, userId: string, loadEvents: EventLoader, today = nyToday()) {
  const [goals, budget, todos, calendar] = await Promise.all([
    goalsSection(db, userId, today), budgetSection(db, userId), todosSection(db, userId, today), calendarSection(db, userId, today, loadEvents),
  ]);
  const todoLine = (t: { text: string; due_date: string | null; due_time: string | null }) => `${t.text}${t.due_date ? ` (${t.due_date}${t.due_time ? ` ${t.due_time}` : ""})` : ""}`;
  return {
    today, time_zone: "America/New_York",
    goals: {
      daily_and_monthly: goals.daily_and_monthly.map(g => g.summary),
      goals_2717: goals.goals_2717.map(g => `${g.goal}: ${g.status}${g.progress ? ` (${g.progress})` : ""}`),
    },
    budget: {
      month: budget.month,
      groups: budget.groups.map(g => `${g.name}: ${money(Math.abs(g.left))} ${g.over ? "over" : "left"}`),
      fixed_left_to_pay: money(budget.fixed.left_to_pay),
      unassigned_count: budget.unassigned_count,
    },
    todos: { overdue: todos.overdue.map(todoLine), due_today: todos.due_today.map(todoLine), next_7_days: todos.upcoming.map(todoLine) },
    calendar: {
      ...(calendar.note ? { note: calendar.note } : {}),
      events: calendar.events.map(e => `${e.date} ${e.all_day ? "all day" : e.start}: ${e.title} [${e.calendar}]`),
    },
  };
}

// ---------- The only two writes (plus reading back focus check-offs) ----------

export interface BriefInput {
  date: string; title: string; summary?: string; body?: string;
  focus?: { title: string; note?: string }[];
  news?: { headline: string; why: string; source: string; url: string; category?: string }[];
}

/** Checks a brief and returns exactly what gets stored. Anything out of bounds is refused, never trimmed to fit. */
export function validateBrief(input: BriefInput) {
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const title = text(input.title), body = text(input.body), summary = text(input.summary);
  if (!DATE.test(input.date) || Number.isNaN(Date.parse(`${input.date}T00:00:00Z`))) throw new ToolError("date must be YYYY-MM-DD.");
  if (!title || title.length > 200) throw new ToolError("title is required, up to 200 characters.");
  if (body.length > 4000) throw new ToolError("body can be up to 4,000 characters.");
  if (summary.length > 400) throw new ToolError("summary can be up to 400 characters (1 to 2 sentences).");
  if (input.focus !== undefined && !Array.isArray(input.focus)) throw new ToolError("focus must be a list.");
  if (input.news !== undefined && !Array.isArray(input.news)) throw new ToolError("news must be a list.");
  if ((input.focus?.length ?? 0) > 7) throw new ToolError("focus can have up to 7 items.");
  if ((input.news?.length ?? 0) > 12) throw new ToolError("news can have up to 12 items.");
  const seen = new Set<string>();
  const focus = (input.focus ?? []).map((f, i) => {
    const t = text(f?.title), note = text(f?.note);
    if (!t || t.length > 140) throw new ToolError(`focus[${i}].title is required, up to 140 characters.`);
    if (note.length > 200) throw new ToolError(`focus[${i}].note can be up to 200 characters.`);
    if (seen.has(focusKey(t))) throw new ToolError(`focus[${i}].title repeats an earlier focus item.`);
    seen.add(focusKey(t));
    return note ? { title: t, note } : { title: t };
  });
  const news = (input.news ?? []).map((n, i) => {
    const headline = text(n?.headline), why = text(n?.why), source = text(n?.source), url = safeUrl(n?.url), category = text(n?.category);
    if (!headline || headline.length > 200) throw new ToolError(`news[${i}].headline is required, up to 200 characters.`);
    if (!why || why.length > 300) throw new ToolError(`news[${i}].why is required, up to 300 characters.`);
    if (!source || source.length > 80) throw new ToolError(`news[${i}].source is required, up to 80 characters.`);
    if (!url || url.length > 2000) throw new ToolError(`news[${i}].url must be an http or https link.`);
    if (category.length > 30) throw new ToolError(`news[${i}].category can be up to 30 characters.`);
    return category ? { headline, why, source, url, category } : { headline, why, source, url };
  });
  if (!body && !summary && !focus.length && !news.length) throw new ToolError("Give at least one of summary, focus, news or body.");
  return { date: input.date, title, summary: summary || null, body, focus, news };
}

export async function postBrief(db: Db, userId: string, input: BriefInput, now = new Date()) {
  const b = validateBrief(input);
  const { householdId } = await profileOf(db, userId);
  const before = await rows(db.from("morning_briefs").select("id").eq("user_id", userId).eq("brief_date", b.date));
  // Check-offs Joe already made are kept: the done list is not part of what gets written here.
  const { error } = await db.from("morning_briefs").upsert(
    { household_id: householdId, user_id: userId, brief_date: b.date, title: b.title, summary: b.summary, body: b.body, focus: b.focus, news: b.news, posted_at: now.toISOString() },
    { onConflict: "user_id,brief_date" });
  if (error) throw new ToolError("Perritt couldn't save the brief.");
  return { saved: true, replaced: before.length > 0, date: b.date, focus_count: b.focus.length, news_count: b.news.length };
}

/** Joe's focus items from recent days with whether he checked them off, newest day first. */
export async function focusHistory(db: Db, userId: string, today: string, days = 7) {
  const span = Math.min(30, Math.max(1, Math.round(Number(days) || 7)));
  const from = addDays(today, -(span - 1));
  const list = await rows<Record<string, unknown>>(db.from("morning_briefs").select("id,brief_date,title,body,summary,focus,news,focus_done,posted_at")
    .eq("user_id", userId).gte("brief_date", from).lte("brief_date", today).order("brief_date", { ascending: false }).limit(31));
  const briefs = list.map(normalizeBrief).sort((a, b) => b.brief_date.localeCompare(a.brief_date));
  return {
    today, from, to: today,
    days: briefs.map(b => ({
      date: b.brief_date, title: b.title,
      focus: b.focus.map(f => {
        const at = focusDoneAt(b, f.title);
        return { title: f.title, note: f.note ?? null, done: !!at, done_at: at };
      }),
    })),
  };
}

/** Recent briefs in short form: title, focus with done status and news headlines with category, newest day first. */
export async function recentBriefs(db: Db, userId: string, today: string, days = 7) {
  const span = Math.min(14, Math.max(1, Math.round(Number(days) || 7)));
  const from = addDays(today, -(span - 1));
  const list = await rows<Record<string, unknown>>(db.from("morning_briefs").select("id,brief_date,title,body,summary,focus,news,focus_done,posted_at")
    .eq("user_id", userId).gte("brief_date", from).lte("brief_date", today).order("brief_date", { ascending: false }).limit(15));
  const briefs = list.map(normalizeBrief).sort((a, b) => b.brief_date.localeCompare(a.brief_date));
  return {
    today, from, to: today,
    days: briefs.map(b => ({
      date: b.brief_date, title: b.title,
      focus: b.focus.map(f => ({ title: f.title, done: !!focusDoneAt(b, f.title) })),
      news: b.news.map(n => ({ headline: n.headline, category: n.category ?? null })),
    })),
  };
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export async function addReminder(db: Db, userId: string, input: { text: string; due_date: string; due_time?: string; notes?: string }, now = new Date()) {
  const text = input.text.trim();
  if (!text || text.length > 300) throw new ToolError("text is required, up to 300 characters.");
  if (!DATE.test(input.due_date) || Number.isNaN(Date.parse(`${input.due_date}T00:00:00Z`))) throw new ToolError("due_date must be YYYY-MM-DD.");
  if (input.due_date < nyToday(now)) throw new ToolError("due_date is in the past.");
  if (input.due_time && !TIME.test(input.due_time)) throw new ToolError("due_time must be HH:MM in 24-hour Eastern time.");
  const notes = input.notes?.trim() || null;
  if (notes && notes.length > 2000) throw new ToolError("notes can be up to 2,000 characters.");
  const { householdId } = await profileOf(db, userId);

  const existing = await rows<{ text: string }>(db.from("home_list_items").select("text").eq("list_type", "todo").eq("user_id", userId).eq("due_date", input.due_date));
  const duplicate = { created: false, duplicate: true, reminder: false, message: "A to do with the same text already exists for that date." };
  if (existing.some(e => same(e.text, text))) return duplicate;

  const { data, error } = await db.from("home_list_items").insert({
    household_id: householdId, list_type: "todo", user_id: userId, created_by: userId, text,
    due_date: input.due_date, due_time: input.due_time ?? null, notes, source: "claude",
  }).select("id").single();
  if (error) {
    if (error.code === "23505") return duplicate;
    throw new ToolError("Perritt couldn't add that to do.");
  }

  // Same reminder the app's "Remind me" switch sets: a push to the owner at the due time.
  let reminder = false;
  if (input.due_time) {
    const rule = { kind: "at" };
    const at = await db.rpc("compute_remind_at", { _rule: rule, _due_date: input.due_date, _due_time: input.due_time });
    if (!at.error && at.data && Date.parse(at.data) > now.getTime()) {
      const saved = await db.from("todo_reminders").insert({ todo_id: data.id, user_id: userId, rule, remind_at: at.data });
      reminder = !saved.error;
    }
  }
  return { created: true, duplicate: false, reminder, message: reminder ? "Added with a reminder at the due time." : input.due_time ? "Added. The time has already passed, so no reminder was set." : "Added without a reminder (no time given)." };
}
