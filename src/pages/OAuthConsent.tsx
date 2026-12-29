import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

type Details = { client?: { name?: string }; redirect_url?: string; redirect_to?: string };

/** Shown when an assistant (Claude) asks to connect. Reached only while signed in; the sign-in screen shows first otherwise. */
export default function OAuthConsent() {
  const [params] = useSearchParams();
  const authorizationId = params.get('authorization_id') ?? '';
  const { isAdmin, preview } = useAuth();
  const [details, setDetails] = useState<Details | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!authorizationId) { setError('This connection request is missing its details. Start again from Claude.'); return; }
      const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(authorizationId);
      if (!active) return;
      if (error) { setError('This connection request has expired or is no longer valid. Start again from Claude.'); return; }
      const d = data as unknown as Details;
      const immediate = d?.redirect_url ?? d?.redirect_to;
      if (immediate && !d?.client) { window.location.href = immediate; return; }
      setDetails(d);
    })();
    return () => { active = false; };
  }, [authorizationId]);

  const decide = async (approve: boolean) => {
    if (approve && (!isAdmin || preview)) return;
    setBusy(true);
    const { data, error } = approve
      ? await supabase.auth.oauth.approveAuthorization(authorizationId)
      : await supabase.auth.oauth.denyAuthorization(authorizationId);
    const d = data as unknown as Details | null;
    const target = d?.redirect_url ?? d?.redirect_to;
    if (error || !target) { setBusy(false); setError("That didn't go through. Start again from Claude."); return; }
    window.location.href = target;
  };

  const name = details?.client?.name ?? 'An assistant';
  return (
    <main className="min-h-screen bg-background flex items-center justify-center px-6">
      <div className="w-full max-w-sm bg-card rounded-2xl shadow-sm border border-border p-6 space-y-4">
        <h1 className="font-display text-xl font-bold text-foreground">Connect to Perritt</h1>
        {error ? <p className="text-sm text-destructive">{error}</p> : !details ? <p className="text-sm text-muted-foreground">Loading…</p> : !isAdmin || preview ? (
          <>
            <p className="text-sm text-muted-foreground">This connection is only available on Joe's sign-in.</p>
            <button disabled={busy} onClick={() => decide(false)} className="w-full py-3 rounded-xl border border-border text-sm font-semibold text-foreground disabled:opacity-50">Cancel</button>
          </>
        ) : (
          <>
            <p className="text-sm text-foreground"><strong>{name}</strong> wants to connect to Perritt as you.</p>
            <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-1">
              <li>Read your goals, budget summaries, to dos and calendar</li>
              <li>Post your morning brief</li>
              <li>Add to dos with reminders for you</li>
            </ul>
            <p className="text-xs text-muted-foreground">It only works while the Claude connection is switched on under More.</p>
            <div className="flex gap-2">
              <button disabled={busy} onClick={() => decide(false)} className="flex-1 py-3 rounded-xl border border-border text-sm font-semibold text-foreground disabled:opacity-50">Deny</button>
              <button disabled={busy} onClick={() => decide(true)} className="flex-1 py-3 rounded-xl bg-accent text-accent-foreground text-sm font-semibold disabled:opacity-50">Approve</button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
