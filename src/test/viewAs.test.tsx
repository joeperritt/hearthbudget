import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const JOE = '13efdfc1-0000-4000-8000-000000000001';
const KATIE = '72e11e46-0000-4000-8000-000000000002';
const HOUSE = 'house-1';

const h = vi.hoisted(() => {
  const state = {
    signedIn: '' as string,
    writes: [] as string[],
    rpcs: [] as string[],
    invokes: [] as string[],
    profiles: [] as Record<string, unknown>[],
    roles: [] as { user_id: string; role: string }[],
  };
  const from = (table: string) => {
    const eq: Record<string, unknown> = {}, neq: Record<string, unknown> = {};
    let one = false;
    const rows = () => {
      const all: Record<string, unknown>[] = table === 'profiles' ? state.profiles : table === 'user_roles' ? state.roles : [];
      return all.filter(r => Object.entries(eq).every(([k, v]) => r[k] === v) && Object.entries(neq).every(([k, v]) => r[k] !== v));
    };
    const write = (kind: string) => () => { state.writes.push(`${table}.${kind}`); return b; };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const b: any = {
      select: () => b, order: () => b, limit: () => b,
      eq: (k: string, v: unknown) => { eq[k] = v; return b; },
      neq: (k: string, v: unknown) => { neq[k] = v; return b; },
      single: () => { one = true; return b; }, maybeSingle: () => { one = true; return b; },
      insert: write('insert'), update: write('update'), upsert: write('upsert'), delete: write('delete'),
      then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) =>
        Promise.resolve({ data: one ? rows()[0] ?? null : rows(), error: null }).then(ok, bad),
    };
    return b;
  };
  const supabase = {
    from,
    rpc: (fn: string) => { state.rpcs.push(fn); return Promise.resolve({ data: fn === 'get_member_display_prefs' ? { budget_prefs: { show_other_buckets: true }, cards: ['todo', 'calendar'] } : null, error: null }); },
    functions: { invoke: (name: string) => { state.invokes.push(name); return Promise.resolve({ data: {}, error: null }); } },
    auth: {
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      getSession: () => Promise.resolve({ data: { session: state.signedIn ? { user: { id: state.signedIn, email: 'x@example.com' } } : null } }),
      signOut: (o?: { scope?: string }) => { state.writes.push(`auth.signOut:${o?.scope ?? 'local'}`); return Promise.resolve({ error: null }); },
      signInWithPassword: () => { state.writes.push('auth.signIn'); return Promise.resolve({ data: {}, error: null }); },
      updateUser: () => { state.writes.push('auth.updateUser'); return Promise.resolve({ data: {}, error: null }); },
    },
  };
  return { state, supabase };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: h.supabase }));

import { supabase } from '@/integrations/supabase/client';
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { ProfileTab } from '@/components/keeper/ProfileTab';
import { PreviewBanner } from '@/components/keeper/PreviewBanner';
import { installPreviewGuard } from '@/lib/previewGuard';
import { blockIfPreview, isPreviewing, resetPreviewForTests } from '@/lib/preview';
import { loadLayoutPref } from '@/lib/layoutPrefs';
import { readSnapshot, writeSnapshot } from '@/lib/snapshot';
import { bucketPerson, buildBucketGroups } from '@/lib/myBuckets';

const cats = ['j-misc', 'j-eating', 'k-misc', 'k-selfcare', 'k-eating', 'groceries', 'hosting-gifts'].map(id => ({ id, name: id, budgeted: 100 }));

/** Shows what the app works out for "the signed-in person": id, admin, and their Budget home groups. */
function Probe() {
  const { user, profile, isAdmin, startPreview } = useAuth();
  const groups = buildBucketGroups({ person: bucketPerson(profile?.display_name), showOther: false, categories: cats, fixed: [{ id: 'nuuly', name: 'Nuuly', budgeted: 50 }], spent: {}, adjustments: {} });
  return (
    <div>
      <span data-testid="uid">{user?.id}</span>
      <span data-testid="admin">{String(isAdmin)}</span>
      <span data-testid="groups">{groups.map(g => g.key).join(',')}</span>
      <button onClick={startPreview}>force preview</button>
    </div>
  );
}

const app = () => render(<AuthProvider><PreviewBanner /><ProfileTab onSelect={() => {}} householdId={HOUSE} /><Probe /></AuthProvider>);
const theme = () => document.documentElement.dataset.theme;
const snapKeys = () => Object.keys(window.localStorage).filter(k => k.startsWith('perritt-snap:')).sort();

beforeEach(() => {
  installPreviewGuard(supabase);
  resetPreviewForTests();
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
  h.state.writes = []; h.state.rpcs = []; h.state.invokes = [];
  h.state.profiles = [
    { id: 'p1', user_id: JOE, household_id: HOUSE, display_name: 'Joe', avatar_initial: 'J', theme: 'joe' },
    { id: 'p2', user_id: KATIE, household_id: HOUSE, display_name: 'Katie', avatar_initial: 'K', theme: 'katie' },
  ];
  h.state.roles = [{ user_id: JOE, role: 'household_admin' }, { user_id: KATIE, role: 'household_member' }];
});
afterEach(() => { cleanup(); resetPreviewForTests(); });

describe('View as Katie (Joe only)', () => {
  it("shows Katie's groups and theme, blocks every save, and Exit restores Joe's view", async () => {
    h.state.signedIn = JOE;
    app();
    const option = await screen.findByRole('button', { name: /View as Katie/ }, { timeout: 5000 });
    await waitFor(() => expect(theme()).toBe('joe'));
    expect(screen.getByTestId('groups')).toHaveTextContent('joe,household,giving');

    writeSnapshot(JOE, 'budget', { mine: true });
    const before = JSON.stringify(snapKeys().map(k => [k, window.localStorage.getItem(k)]));
    h.state.writes = [];

    fireEvent.click(option);
    expect(await screen.findByTestId('preview-banner')).toHaveTextContent('Viewing as Katie');
    await waitFor(() => expect(theme()).toBe('katie'));
    expect(screen.getByTestId('uid')).toHaveTextContent(KATIE);
    expect(screen.getByTestId('admin')).toHaveTextContent('false');
    expect(screen.getByTestId('groups')).toHaveTextContent('katie,household,giving');
    expect(screen.queryByRole('button', { name: /View as/ })).toBeNull();
    expect(screen.getByText('Signed in as Katie')).toBeInTheDocument();

    // Saves are refused before they reach the backend.
    expect(isPreviewing()).toBe(true);
    expect(blockIfPreview()).toBe(true);
    for (const attempt of [
      supabase.from('home_list_items').insert({} as never),
      supabase.from('transactions').update({} as never).eq('id', 'x'),
      supabase.from('user_home_layouts').upsert({} as never).select().single(),
      supabase.from('habit_logs').delete().eq('user_id', KATIE),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (supabase as any).rpc('set_budget_pref', { pref_key: 'show_other_buckets', pref_value: true }),
      supabase.functions.invoke('create-calendar-event', { body: {} }),
      supabase.functions.invoke('morning-summary', { body: { mode: 'test' } }),
      supabase.auth.updateUser({ password: 'x' }),
      supabase.auth.signInWithPassword({ email: 'x@example.com', password: 'x' }),
      supabase.auth.signOut({ scope: 'others' }),
    ]) {
      const { error } = await attempt;
      expect(error?.message).toBe('Preview only');
    }
    expect(h.state.writes).toEqual([]);
    expect(h.state.rpcs).not.toContain('set_budget_pref');
    expect(h.state.invokes).toEqual([]);

    // Reading still works, and Katie's display choices come from the read-only function.
    const read = await supabase.from('profiles').select('*').eq('user_id', KATIE).single();
    expect((read.data as { display_name: string }).display_name).toBe('Katie');
    await supabase.functions.invoke('calendar-events', { body: {} });
    expect(h.state.invokes).toEqual(['calendar-events']);
    expect((await loadLayoutPref(KATIE, 'budget_prefs')).data).toEqual({ budget_prefs: { show_other_buckets: true } });
    expect(h.state.rpcs).toContain('get_member_display_prefs');

    // Saved screens: Joe's is left exactly as it was, and nothing is stored for Katie.
    writeSnapshot(KATIE, 'budget', { hers: true });
    writeSnapshot(JOE, 'budget', { mine: false });
    expect(readSnapshot(JOE, 'budget')).toBeNull();
    expect(JSON.stringify(snapKeys().map(k => [k, window.localStorage.getItem(k)]))).toBe(before);

    fireEvent.click(screen.getByRole('button', { name: 'Exit' }));
    await waitFor(() => expect(theme()).toBe('joe'));
    expect(screen.queryByTestId('preview-banner')).toBeNull();
    expect(screen.getByTestId('uid')).toHaveTextContent(JOE);
    expect(screen.getByTestId('admin')).toHaveTextContent('true');
    expect(screen.getByTestId('groups')).toHaveTextContent('joe,household,giving');
    expect(await screen.findByRole('button', { name: /View as Katie/ })).toBeInTheDocument();
    expect(readSnapshot(JOE, 'budget')).toEqual({ mine: true });
    writeSnapshot(KATIE, 'budget', { hers: true }); // a late answer from the preview
    // Katie's own row is read directly again once the preview is over (the admin-only function is not used).
    h.state.rpcs = [];
    await loadLayoutPref(KATIE, 'cards');
    expect(h.state.rpcs).toEqual([]);
    expect(snapKeys().some(k => k.includes(KATIE))).toBe(false);

    // Back to normal: Joe's own saves go through again.
    await supabase.from('home_list_items').insert({} as never);
    expect(h.state.writes).toEqual(['home_list_items.insert']);
  });

  it("never offers the option on Katie's login, and cannot be started from it", async () => {
    h.state.signedIn = KATIE;
    app();
    expect(await screen.findByText('Signed in as Katie')).toBeInTheDocument();
    await waitFor(() => expect(theme()).toBe('katie'));
    await new Promise(r => setTimeout(r, 20));
    expect(screen.queryByRole('button', { name: /View as/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'force preview' }));
    await new Promise(r => setTimeout(r, 20));
    expect(isPreviewing()).toBe(false);
    expect(screen.queryByTestId('preview-banner')).toBeNull();
    expect(screen.getByTestId('uid')).toHaveTextContent(KATIE);
    expect(theme()).toBe('katie');
  });
});
