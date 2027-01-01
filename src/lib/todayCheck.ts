/** The Today tab: who gets it, and the live "Perritt check" chips. */
import { HabitDef, HabitLog, WorkoutEntry, monthCount, weekCount, weekStart, workoutWeek } from './habits';

/** Today is Joe's (the household admin's) only, and never part of a "View as" preview. */
export const showsToday = (a: { isAdmin?: boolean; preview?: unknown }) => Boolean(a.isAdmin) && !a.preview;

export type CheckTarget = 'goals' | 'budget' | 'unassigned' | 'todos';
export interface CheckChip { key: string; label: string; target: CheckTarget }

const dayDiff = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
const maxD = (a: string, b: string) => (a > b ? a : b);

/**
 * How many a goal should have by now: its target times the share of the week or month already
 * finished (today not counted, and never counting days before the goal started). From the halfway
 * point on, at least one is expected.
 */
export function expectedByNow(h: Pick<HabitDef, 'target' | 'period' | 'start_date'>, today: string) {
  const month = today.slice(0, 7);
  const periodStart = h.period === 'week' ? maxD(weekStart(today), `${today.slice(0, 4)}-01-01`) : `${month}-01`;
  const periodDays = h.period === 'week' ? 7 : new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  const elapsed = Math.max(0, dayDiff(maxD(periodStart, h.start_date), today));
  const target = Number(h.target) || 0;
  const expected = Math.floor((target * elapsed) / periodDays);
  return elapsed >= periodDays / 2 && target >= 1 ? Math.max(1, expected) : expected;
}

/** Goals behind pace. A workout goal is behind when either its total or its Lifts count is behind. */
export function goalsBehind(habits: HabitDef[], logs: HabitLog[], today: string, workouts: WorkoutEntry[] = []) {
  return habits.filter(h => h.active !== false && h.start_date <= today).map(h => {
    const done = h.period === 'week' ? weekCount(logs, h.id, today) : monthCount(logs, h.id, today);
    const expected = expectedByNow(h, today);
    let behind = done < expected && done < Number(h.target);
    if (h.kind === 'workout_log' && h.sub_target) {
      const w = workoutWeek(h, logs, workouts, today);
      if (w.lifts < expectedByNow({ ...h, target: w.liftTarget }, today) && w.lifts < w.liftTarget) behind = true;
    }
    return { habit: h, done, expected, behind };
  }).filter(g => g.behind);
}

/** One short goals chip, keeping as many whole names as fit and summarising the rest as +N. */
export function goalsChipLabel(names: string[], maxChars = 56) {
  const prefix = 'Goals behind: ';
  let included = 0;
  for (let i = 0; i < names.length; i++) {
    const remaining = names.length - i - 1;
    const candidate = `${prefix}${names.slice(0, i + 1).join(', ')}${remaining ? ` +${remaining}` : ''}`;
    if (candidate.length <= maxChars || i === 0) included = i + 1;
    else break;
  }
  const remaining = names.length - included;
  return `${prefix}${names.slice(0, included).join(', ')}${remaining ? ` +${remaining}` : ''}`;
}

export function buildCheckChips(o: {
  habits: HabitDef[]; logs: HabitLog[]; workouts?: WorkoutEntry[]; today: string;
  /** Buckets with less than $0 left; null while the budget is still loading. */
  overBuckets: { name: string; remaining: number }[] | null;
  unassigned: number;
}): CheckChip[] {
  const chips: CheckChip[] = [];
  const behind = goalsBehind(o.habits, o.logs, o.today, o.workouts);
  if (behind.length) chips.push({ key: 'goals', target: 'goals', label: goalsChipLabel(behind.map(g => g.habit.name)) });
  const over = o.overBuckets ?? [];
  if (over.length > 0) chips.push({ key: 'buckets', target: 'budget', label: `${over.length} over budget` });
  if (o.unassigned > 0) chips.push({ key: 'unassigned', target: 'unassigned', label: `${o.unassigned} to assign` });
  return chips;
}
