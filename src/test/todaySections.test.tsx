import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { CalEv } from '@/components/home/CalendarMonthDialog';

const TODAY = '2026-12-29';
const NOW = new Date('2026-12-29T15:00:00Z'); // 10:00 AM Eastern
const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));
const calendarState = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
const homeData = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'joe' }, profile: { display_name: 'Joe', household_id: 'hh' }, isAdmin: true, preview: null }) }));
vi.mock('@/hooks/useHomeCalendars', () => ({ useHomeCalendars: () => calendarState.value }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: mocks.invoke } } }));
vi.mock('@/components/home/HomeDataContext', () => ({
  HomeDataProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  useHomeData: () => homeData.value,
}));

import { TodaySchedule } from '@/components/today/TodaySchedule';
import { TodayTodos } from '@/components/today/TodayTodos';

const calendars = [
  { id: 'joe', label: 'Joe', owner_user_id: 'joe', color: '#111111', google_calendar_id: 'joe-google' },
  { id: 'work', label: 'Work', owner_user_id: 'joe', color: '#4285F4', read_only: true, google_calendar_id: null },
  { id: 'hidden', label: 'Hidden', owner_user_id: null, color: '#33B679' },
];
const event = (o: Partial<CalEv>): CalEv => ({
  title: 'Event', start: `${TODAY}T09:00`, end: `${TODAY}T10:00`, allDay: false,
  location: null, calendar: 'Joe', calendarId: 'joe', ...o,
});
const todo = (o: Record<string, unknown>) => ({
  id: 't', text: 'To do', completed: false, created_at: '', completed_at: null, user_id: 'joe',
  due_date: TODAY, due_time: null, notes: null, recurrence: null, series_id: null, source: null, ...o,
});

function setTodos(items: Record<string, unknown>[]) {
  const owners = [
    { key: 'joe', userId: 'joe', label: 'Joe', color: '#111111' },
    { key: 'family', userId: null, label: 'Family', color: '#33B679' },
    { key: 'katie', userId: 'katie', label: 'Katie', color: '#E67C73' },
  ];
  homeData.value = {
    todo: { items, loading: false, update: vi.fn(), toggle: vi.fn(), remove: vi.fn(), skipOccurrence: vi.fn() },
    owners: { owners, ownerOf: (id: string | null) => owners.find(o => o.key === (id ?? 'family')) },
    reminders: { reminders: {}, hasReminder: () => false, save: vi.fn() },
  };
}

beforeEach(() => {
  localStorage.clear();
  mocks.invoke.mockReset();
  mocks.invoke.mockResolvedValue({ data: { events: [], calendars: 0, today: TODAY, errors: [] }, error: null });
  calendarState.value = { calendars, loading: false, failed: false, isVisible: (c: { id: string }) => c.id !== 'hidden' };
  setTodos([]);
});
afterEach(() => { cleanup(); localStorage.clear(); });

describe('Today Schedule', () => {
  it('shows all-day events first, sorts timed events, mutes past events and marks now', async () => {
    mocks.invoke.mockResolvedValue({ data: { today: TODAY, calendars: 3, errors: [], events: [
      event({ title: 'Later', start: `${TODAY}T14:00`, end: `${TODAY}T15:00` }),
      event({ title: 'Past', start: `${TODAY}T08:00`, end: `${TODAY}T09:00` }),
      event({ title: 'All-day planning', allDay: true, start: TODAY, end: '2026-12-30' }),
      event({ title: 'Work call', start: `${TODAY}T11:00`, end: `${TODAY}T12:00`, calendar: 'Work', calendarId: 'work' }),
      event({ title: 'Hidden event', calendarId: 'hidden' }),
    ] }, error: null });
    render(<TodaySchedule today={TODAY} now={NOW} />);
    const schedule = await screen.findByRole('region', { name: 'Schedule' });
    await within(schedule).findByText('All-day planning');
    expect(within(schedule).getAllByRole('button').map(b => b.textContent)).toEqual([
      expect.stringContaining('All-day planning'), expect.stringContaining('Past'),
      expect.stringContaining('Work call'), expect.stringContaining('Later'),
    ]);
    expect(within(schedule).getByRole('button', { name: /Past/ }).className).toMatch(/opacity-60/);
    expect(within(schedule).getByTestId('now-marker')).toBeInTheDocument();
    expect(within(schedule).queryByText('Hidden event')).toBeNull();

    fireEvent.click(within(schedule).getByRole('button', { name: /Work call/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('View only')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Edit/ })).toBeNull();
  });

  it('refreshes quietly when Home asks calendars to refresh', async () => {
    mocks.invoke.mockResolvedValue({ data: { today: TODAY, calendars: 1, errors: [], events: [event({ title: 'Only event' })] }, error: null });
    render(<TodaySchedule today={TODAY} now={NOW} />);
    expect(await screen.findByText('Only event')).toBeInTheDocument();
    mocks.invoke.mockClear();
    window.dispatchEvent(new Event('keeper-calendar-refresh'));
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(1));
    expect(mocks.invoke).toHaveBeenCalledWith('calendar-events', { body: { from: TODAY, to: TODAY } });
  });

  it('shows the empty message when there is nothing today', async () => {
    render(<TodaySchedule today={TODAY} now={NOW} />);
    expect(await screen.findByText('Nothing on the calendar today.')).toBeInTheDocument();
  });
});

describe('Today To do', () => {
  it('shows overdue first, then today, folds in Claude tags and excludes later or Katie items', async () => {
    setTodos([
      todo({ id: 'today-family', text: 'Family today', user_id: null, due_time: '11:00' }),
      todo({ id: 'later', text: 'Later Claude', source: 'claude', due_date: '2026-12-30' }),
      todo({ id: 'overdue-joe', text: 'Overdue Joe', due_date: '2026-12-28', due_time: '09:00' }),
      todo({ id: 'katie', text: 'Katie only', user_id: 'katie', due_date: '2026-12-27' }),
      todo({ id: 'claude', text: 'Claude today', source: 'claude', due_time: '10:00' }),
      todo({ id: 'overdue-family', text: 'Family overdue', user_id: null, due_date: '2026-12-27' }),
      todo({ id: 'done', text: 'Done today', completed: true }),
      todo({ id: 'nodate', text: 'No date', due_date: null }),
    ]);
    render(<TodayTodos today={TODAY} />);
    const section = await screen.findByRole('region', { name: 'To do' });
    expect(within(section).getByText('Overdue')).toBeInTheDocument();
    expect(within(section).getByText('Today')).toBeInTheDocument();
    expect(within(section).getByText('Family overdue')).toBeInTheDocument();
    expect(within(section).getByText('Overdue Joe')).toBeInTheDocument();
    expect(within(section).getByText('Claude today')).toBeInTheDocument();
    expect(within(section).getByText('from Claude')).toBeInTheDocument();
    expect(within(section).queryByText('Later Claude')).toBeNull();
    expect(within(section).queryByText('Katie only')).toBeNull();
    expect(within(section).queryByText('Done today')).toBeNull();
    expect(within(section).queryByText('No date')).toBeNull();

    // The title has a line to itself; the tag and time sit on the smaller line under it, and the row has no remove button.
    const claudeRow = screen.getByText('Claude today').closest('li')!;
    expect(within(claudeRow).getByTestId('todo-title')).toHaveTextContent(/^Claude today$/);
    expect(within(claudeRow).getByTestId('todo-meta')).toHaveTextContent(/from Claude.*10am/);
    expect(within(section).queryByRole('button', { name: 'Delete' })).toBeNull();

    fireEvent.click(screen.getByText('Claude today'));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Text')).toHaveValue('Claude today');
    fireEvent.change(within(dialog).getByLabelText('Text'), { target: { value: 'Edited by Joe' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect((homeData.value as any).todo.update).toHaveBeenCalledWith('claude', expect.objectContaining({ text: 'Edited by Joe' }));

    const row = screen.getByText('Claude today').closest('li')!;
    fireEvent.click(within(row).getByRole('button', { name: 'Check off' }));
    expect((homeData.value as any).todo.toggle).toHaveBeenCalledWith(expect.objectContaining({ id: 'claude' }));
  });

  it('removes a to do from the edit sheet', async () => {
    setTodos([todo({ id: 'one', text: 'Only one' })]);
    render(<TodayTodos today={TODAY} />);
    fireEvent.click(await screen.findByText('Only one'));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect((homeData.value as any).todo.remove).toHaveBeenCalledWith('one');
  });

  it('says all clear when nothing is overdue or due today', async () => {
    render(<TodayTodos today={TODAY} />);
    expect(await screen.findByText('All clear for today.')).toBeInTheDocument();
  });
});
