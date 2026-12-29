import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const auth = vi.hoisted(() => ({ value: { user: { id: 'joe' }, profile: { display_name: 'Joe', household_id: 'hh' }, isAdmin: true, preview: false, previewTarget: null, startPreview: () => {}, signOut: () => {} } as Record<string, unknown> }));
const briefs = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[] }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth.value }));
vi.mock('@/integrations/supabase/client', () => {
  const q: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'order']) q[m] = () => q;
  q.limit = () => Promise.resolve({ data: briefs.rows, error: null });
  return { supabase: { from: () => q } };
});
import { ProfileTab } from '@/components/keeper/ProfileTab';
import { ListRow } from '@/components/home/ListRow';

afterEach(() => { cleanup(); briefs.rows = []; localStorage.clear(); });

describe('Claude connection on the More page', () => {
  it("shows on Joe's login and never on Katie's", () => {
    const onSelect = vi.fn();
    render(<ProfileTab onSelect={onSelect} householdId="hh" />);
    fireEvent.click(screen.getByText('Claude connection'));
    expect(onSelect).toHaveBeenCalledWith('claude');
    cleanup();
    auth.value = { ...auth.value, user: { id: 'katie' }, profile: { display_name: 'Katie', household_id: 'hh' }, isAdmin: false };
    render(<ProfileTab onSelect={onSelect} householdId="hh" />);
    expect(screen.queryByText('Claude connection')).toBeNull();
    auth.value = { ...auth.value, user: { id: 'joe' }, profile: { display_name: 'Joe', household_id: 'hh' }, isAdmin: true };
  });
});

describe('to dos added by Claude', () => {
  it('carry a small "from Claude" tag; other to dos do not', () => {
    const base = { id: 't', text: 'Call Clete', completed: false, created_at: '', completed_at: null, user_id: 'joe', due_date: null, due_time: null, notes: null, recurrence: null, series_id: null };
    const props = { onToggle: () => {}, onDelete: () => {}, onEdit: () => {} };
    const { rerender } = render(<ul><ListRow item={{ ...base, source: 'claude' }} {...props} /></ul>);
    expect(screen.getByText('from Claude')).toBeInTheDocument();
    rerender(<ul><ListRow item={{ ...base, source: null }} {...props} /></ul>);
    expect(screen.queryByText('from Claude')).toBeNull();
  });
});
