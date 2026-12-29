import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { clearSnapshots, readSnapshot, writeSnapshot } from '@/lib/snapshot';
import { applyTheme, themeFor } from '@/lib/theme';
import { isPreviewing, setPreviewUser } from '@/lib/preview';

const firstName = (name: string | null | undefined) => (name ?? '').trim().split(/\s+/)[0] || 'them';

interface Profile {
  id: string;
  user_id: string;
  household_id: string;
  display_name: string;
  avatar_initial: string;
  theme?: string | null;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  isAdmin: boolean;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  /** Set while the admin is viewing the app as another household member (view only). */
  preview: { name: string } | null;
  /** The person the admin can view as. Always null for everyone else, and while a preview is on. */
  previewTarget: { name: string } | null;
  startPreview: () => void;
  stopPreview: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  // "View as": the other household member, for the admin only. Never saved, so a restart is always the real login.
  const [target, setTarget] = useState<Profile | null>(null);
  const [viewing, setViewing] = useState<Profile | null>(null);

  const stopPreview = useCallback(() => { setPreviewUser(null); setViewing(null); }, []);
  const startPreview = () => {
    if (!user || !isAdmin || !target || viewing) return;
    setPreviewUser(target.user_id); // before the screens re-open, so nothing is read from or written to saved screens
    setViewing(target);
  };

  useEffect(() => {
    if (!user || !profile || profile.user_id !== user.id || !isAdmin) { setTarget(null); return; }
    let cancelled = false;
    supabase.from('profiles').select('*').eq('household_id', profile.household_id).neq('user_id', user.id).order('created_at').limit(1)
      .then(({ data }) => { if (!cancelled) setTarget((data?.[0] as Profile | undefined) ?? null); });
    return () => { cancelled = true; };
  }, [user?.id, profile?.user_id, profile?.household_id, isAdmin]);

  // A preview ends the moment the real login is gone or is not an admin.
  useEffect(() => { if (viewing && (!user || !isAdmin)) stopPreview(); }, [viewing, user?.id, isAdmin, stopPreview]);

  const fetchProfile = async (userId: string) => {
    const { data } = await supabase.from('profiles').select('*').eq('user_id', userId).single();
    if (data) { setProfile(data as Profile); writeSnapshot(userId, 'auth-profile', data); }
  };

  const checkAdmin = async (userId: string) => {
    const { data } = await supabase.from('user_roles').select('role').eq('user_id', userId);
    if (!data) return;
    const admin = data.some(r => r.role === 'household_admin' || r.role === 'system_admin');
    setIsAdmin(admin);
    writeSnapshot(userId, 'auth-admin', admin);
  };

  /** Seed profile/admin from this user's snapshot so screens can render before the network answers. */
  const seedFromSnapshot = (userId: string) => {
    const p = readSnapshot<Profile>(userId, 'auth-profile');
    if (p && p.user_id === userId && typeof p.household_id === 'string') {
      setProfile(cur => (cur && cur.user_id === userId ? cur : p));
      const a = readSnapshot<boolean>(userId, 'auth-admin');
      if (typeof a === 'boolean') setIsAdmin(a);
      return true;
    }
    return false;
  };

  // Colors follow the signed-in person; the sign-in screen keeps the original look.
  useEffect(() => {
    if (user && viewing) applyTheme(themeFor(viewing));
    else applyTheme(user && profile && profile.user_id === user.id ? themeFor(profile) : 'classic');
  }, [user?.id, profile, viewing]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (event === 'SIGNED_OUT') { stopPreview(); clearSnapshots(); }
      if (session?.user) {
        seedFromSnapshot(session.user.id);
        setTimeout(async () => {
          await Promise.all([fetchProfile(session.user.id), checkAdmin(session.user.id)]);
          if (!isPreviewing()) supabase.from('profiles')
            .update({ last_seen_at: new Date().toISOString() } as any)
            .eq('user_id', session.user.id).then(() => {});
        }, 0);
      } else {
        setProfile(null);
        setIsAdmin(false);
      }
      setLoading(false);
    });

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        const fresh = Promise.all([fetchProfile(session.user.id), checkAdmin(session.user.id)]);
        // With a saved snapshot, show the app now and let the profile refresh in the background.
        if (!seedFromSnapshot(session.user.id)) await fresh;
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  };

  const signOut = async () => {
    stopPreview();
    clearSnapshots();
    await supabase.auth.signOut();
    clearSnapshots();
    setProfile(null);
    setIsAdmin(false);
  };

  // While previewing, every screen sees the other person as "the signed-in person" (their id, name and
  // theme, and not an admin). The real sign-in is untouched and every save is blocked (src/lib/previewGuard.ts).
  const active = user && viewing ? viewing : null;
  const shownUser = useMemo(() => (user && active ? ({ ...user, id: active.user_id } as User) : user), [user, active?.user_id]);

  return (
    <AuthContext.Provider value={{
      user: shownUser, session, profile: active ?? profile, isAdmin: active ? false : isAdmin, loading, signIn, signOut,
      preview: active ? { name: firstName(active.display_name) } : null,
      previewTarget: !active && user && isAdmin && target ? { name: firstName(target.display_name) } : null,
      startPreview, stopPreview,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
