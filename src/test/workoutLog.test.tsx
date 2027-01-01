import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { HabitDef, HabitLog, WorkoutEntry, groupWorkoutsByWeek, workoutSummary, workoutWeek, workoutsAsLogs, ytdWeeklyAvg, weekCount } from '@/lib/habits';
import { goalsBehind } from '@/lib/todayCheck';
import { buildBucketGroups, buildFixedGroup } from '@/lib/myBuckets';

const H: HabitDef = { id: 'w', user_id: 'joe', name: 'Workouts', kind: 'workout_log', target: 6, sub_target: 4, period: 'week', section: 'daily', sort_order: 3, active: true, start_date: '2026-11-26' };
const e = (id: string, entry_date: string, workout_type: WorkoutEntry['workout_type'], note: string | null = null): WorkoutEntry => ({ id, habit_id: 'w', entry_date, workout_type, note });
// Week of Sun Jan 3 – Sat Jan 9, 2027. Earlier plain counts from December stay in habit_logs.
const plain: HabitLog[] = [{ habit_id: 'w', log_date: '2026-12-30', value: 1 }, { habit_id: 'w', log_date: '2026-12-22', value: 2 }];
const entries = [e('1', '2027-01-04', 'weightlifting'), e('2', '2027-01-04', 'golf'), e('3', '2027-01-05', 'weightlifting'), e('4', '2027-01-06', 'other', 'pickleball')];
const all = (list: WorkoutEntry[], p = plain) => [...p, ...workoutsAsLogs(list)];

describe('Workout log', () => {
  it('every type counts toward the total, Weightlifting also toward Lifts, several a day allowed', () => {
    const w = workoutWeek(H, all(entries), entries, '2027-01-07');
    expect(w).toMatchObject({ total: 4, lifts: 2, target: 6, liftTarget: 4, met: false });
    expect(workoutSummary(w)).toBe('Workouts 4/6 · Lifts 2/4');
    expect(w.byType).toEqual([{ label: 'Weightlifting', count: 2 }, { label: 'Golf', count: 1 }, { label: 'Other', count: 1 }]);
  });
  it('is met only when both targets are met', () => {
    const six = [...entries, e('5', '2027-01-07', 'jog'), e('6', '2027-01-08', 'long_walk')];
    expect(workoutWeek(H, all(six), six, '2027-01-08')).toMatchObject({ total: 6, lifts: 2, met: false });
    const lifts = [e('a', '2027-01-03', 'weightlifting'), e('b', '2027-01-04', 'weightlifting'), e('c', '2027-01-05', 'weightlifting'), e('d', '2027-01-06', 'weightlifting')];
    expect(workoutWeek(H, all(lifts), lifts, '2027-01-08')).toMatchObject({ total: 4, lifts: 4, met: false });
    const both = [...lifts, e('x', '2027-01-07', 'golf'), e('y', '2027-01-07', 'basketball')];
    expect(workoutWeek(H, all(both), both, '2027-01-08')).toMatchObject({ total: 6, lifts: 4, met: true });
  });
  it('keeps earlier counts: they count toward the total only and show as untyped Workout lines', () => {
    const dec = [e('n', '2026-12-29', 'weightlifting')];
    const w = workoutWeek(H, all(dec), dec, '2026-12-31');
    expect(w).toMatchObject({ total: 2, lifts: 1 });
    expect(w.byType).toEqual([{ label: 'Weightlifting', count: 1 }, { label: 'Workout', count: 1 }]);
    expect(weekCount(all([]), 'w', '2026-12-22')).toBe(2);
    const g = groupWorkoutsByWeek([], plain, 'w');
    expect(g.flatMap(x => x.items).map(i => [i.entry_date, i.label, !!i.entry])).toEqual([['2026-12-30', 'Workout', false], ['2026-12-22', 'Workout', false], ['2026-12-22', 'Workout', false]]);
  });
  it('the log groups by week, newest first, with type, date and note', () => {
    const g = groupWorkoutsByWeek(entries, plain, 'w');
    expect(g.map(x => x.label)).toEqual(['Week of Jan 3, 2027', 'Week of Dec 27, 2026', 'Week of Dec 20, 2026']);
    expect(g[0].items.map(i => [i.label, i.entry_date, i.note])).toEqual([['Other', '2027-01-06', 'pickleball'], ['Weightlifting', '2027-01-05', null], ['Weightlifting', '2027-01-04', null], ['Golf', '2027-01-04', null]]);
    expect(g[0].lifts).toBe(2);
    // The week that holds Jan 1 is split at the new year, like the weekly counts.
    expect(groupWorkoutsByWeek([e('j', '2027-01-02', 'jog')], [{ habit_id: 'w', log_date: '2026-12-31', value: 1 }], 'w').map(x => x.label)).toEqual(['Week of Jan 1, 2027', 'Week of Dec 27, 2026']);
  });
  it('averages count every workout and still reset on Jan 1', () => {
    expect(ytdWeeklyAvg(all(entries), H, '2027-01-09', '2027-01-09')).toBeCloseTo((4 * 7) / 9);
  });
  it('is behind pace when either the total or the Lifts count is behind', () => {
    // Thursday Jan 7: 4 of 7 days done, so 3 workouts and 2 lifts are expected by now.
    const noLifts = [e('1', '2027-01-03', 'golf'), e('2', '2027-01-04', 'jog'), e('3', '2027-01-05', 'golf')];
    expect(goalsBehind([H], all(noLifts, []), '2027-01-07', noLifts).map(x => x.habit.name)).toEqual(['Workouts']);
    const fewTotal = [e('1', '2027-01-03', 'weightlifting'), e('2', '2027-01-04', 'weightlifting')];
    expect(goalsBehind([H], all(fewTotal, []), '2027-01-07', fewTotal)).toHaveLength(1);
    const fine = [...fewTotal, e('3', '2027-01-05', 'golf')];
    expect(goalsBehind([H], all(fine, []), '2027-01-07', fine)).toHaveLength(0);
  });
});

describe('Fixed card', () => {
  const c = (id: string, name: string, budgeted: number) => ({ id, name, budgeted });
  const fixed = [c('mortgage', 'Mortgage', 3560.8), c('nuuly', 'Nuuly', 104.86), c('water', 'Water', 150)];
  it("leaves Nuuly out of the rows and the left-to-pay total, and keeps it in Katie's buckets", () => {
    const g = buildFixedGroup(fixed, { water: 50 }, {});
    expect(g.rows.map(r => r.name)).toEqual(['Mortgage', 'Water']);
    expect(g.total).toBe(3660.8);
    const cats = [c('k-misc', 'K-Misc', 250), c('j-misc', 'J-Misc', 300)];
    for (const showOther of [false, true]) {
      const groups = buildBucketGroups({ person: 'joe', showOther, categories: cats, fixed, spent: {}, adjustments: {} });
      expect(groups.some(x => x.key === 'katie')).toBe(showOther);
      if (showOther) expect(groups.find(x => x.key === 'katie')!.rows.map(r => r.name)).toContain('Nuuly');
    }
    expect(buildBucketGroups({ person: 'katie', showOther: false, categories: cats, fixed, spent: {}, adjustments: {} })[0].rows.map(r => r.name)).toEqual(['K-Misc', 'Nuuly']);
  });
});

// ---------- The Home row and its sheets ----------
const save = vi.fn(async () => true), del = vi.fn(async () => true);
const state = { workouts: [e('1', '2027-01-04', 'weightlifting'), e('2', '2027-01-04', 'golf')] };
vi.mock('@/hooks/useDailyGoals', () => ({
  useDailyGoals: () => ({
    habits: [H], dayLogs: [{ habit_id: 'w', log_date: '2026-12-30', value: 1 }], notes: [], workouts: state.workouts, loading: false,
    logs: [{ habit_id: 'w', log_date: '2026-12-30', value: 1 }, ...workoutsAsLogs(state.workouts)],
    setValue: vi.fn(), saveNote: vi.fn(), deleteNote: vi.fn(), saveWorkout: save, deleteWorkout: del,
  }),
}));
vi.mock('@/lib/habits', async orig => ({ ...(await orig<typeof import('@/lib/habits')>()), nyToday: () => '2027-01-05' }));

describe('Workouts on Home', () => {
  it('shows both counts, logs a typed workout from the sheet and lists the log by week', async () => {
    const { DailyGoalsCard } = await import('@/components/home/DailyGoalsCard');
    render(<DailyGoalsCard />);
    expect(screen.getByRole('button', { name: 'Workouts log' })).toHaveTextContent('Workouts 2/6 · Lifts 1/4');

    fireEvent.click(screen.getByRole('button', { name: 'Log Workouts' }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getAllByRole('radio').map(r => r.textContent)).toEqual(['Weightlifting', 'Long walk', 'Jog', 'Golf', 'Basketball', 'Other']);
    expect(within(sheet).getByLabelText('Date')).toHaveValue('2027-01-05');
    expect(within(sheet).getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(within(sheet).queryByLabelText('Note (optional)')).toBeNull();
    fireEvent.click(within(sheet).getByRole('radio', { name: 'Other' }));
    fireEvent.change(within(sheet).getByLabelText('Note (optional)'), { target: { value: 'pickleball' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith('w', 'other', '2027-01-05', 'pickleball', undefined));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Workouts log' }));
    const log = await screen.findByRole('dialog');
    expect(within(log).getByRole('region', { name: 'Week of Jan 3, 2027' })).toHaveTextContent('Weightlifting');
    const old = within(log).getByRole('region', { name: 'Week of Dec 27, 2026' });
    expect(old).toHaveTextContent('Workout');
    expect(within(old).queryByRole('button')).toBeNull(); // earlier counts can't be edited or deleted
    fireEvent.click(within(log).getByRole('button', { name: /^Delete Golf/ }));
    fireEvent.click(within(log).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(del).toHaveBeenCalledWith('2'));
  });
});
