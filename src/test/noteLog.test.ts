import { describe, expect, it } from 'vitest';
import { NoteEntry, groupNotesByMonth, monthCount, monthsLogged, nameSuggestions, noteSummary, notesAsLogs, ytdWeeklyAvg } from '@/lib/habits';

const n = (id: string, entry_date: string, recipient: string, habit_id = 'hn'): NoteEntry => ({ id, habit_id, entry_date, recipient });
const notes = [n('1', '2026-12-29', 'Dad'), n('2', '2026-12-30', 'Clete'), n('3', '2026-12-30', 'Mom'), n('4', '2027-01-05', 'dad'), n('5', '2027-01-02', 'Pastor Mike'), n('6', '2027-01-03', 'Other', 'x')];

describe('Handwritten note log', () => {
  it('several notes in one month all count, even on the same day', () => {
    const logs = notesAsLogs(notes);
    expect(monthCount(logs, 'hn', '2026-12-31')).toBe(3);
    expect(monthCount(logs, 'hn', '2027-01-10')).toBe(2);
    expect(monthCount(logs, 'hn', '2027-02-01')).toBe(0);
    expect([...monthsLogged(logs, 'hn', 2027)]).toEqual([1]);
  });
  it('averages count entries and reset on Jan 1', () => {
    const logs = notesAsLogs(notes);
    expect(ytdWeeklyAvg(logs, { id: 'hn', start_date: '2026-12-29' }, '2027-01-07', '2027-01-07')).toBeCloseTo(2);
  });
  it('the row shows the count and the names for that month', () => {
    expect(noteSummary(notes, 'hn', '2026-12-30', 1)).toBe('3 this month · Dad, Clete, Mom');
    expect(noteSummary(notes, 'hn', '2027-01-06', 1)).toBe('2 this month · Pastor Mike, dad');
    expect(noteSummary(notes, 'hn', '2027-02-01', 1)).toBe('This month 0 of 1');
  });
  it('history is grouped by month, newest first', () => {
    const g = groupNotesByMonth(notes, 'hn');
    expect(g.map(x => x.label)).toEqual(['January 2027', 'December 2026']);
    expect(g[0].entries.map(e => e.recipient)).toEqual(['dad', 'Pastor Mike']);
    expect(g[1].entries.map(e => e.entry_date)).toEqual(['2026-12-30', '2026-12-30', '2026-12-29']);
  });
  it('suggests names used before once each, most recent first', () => {
    expect(nameSuggestions(notes.filter(x => x.habit_id === 'hn'))).toEqual(['dad', 'Pastor Mike', 'Clete', 'Mom']);
  });
});
