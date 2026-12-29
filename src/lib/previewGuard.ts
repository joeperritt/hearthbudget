import { toast } from 'sonner';
import { isPreviewing, markGesture, noteBlocked, recentGesture, recentlyBlocked } from '@/lib/preview';

/** Safety net for "View as": while previewing, nothing can be saved through the backend client. */
export const PREVIEW_ERROR = { message: 'Preview only', code: 'PREVIEW_ONLY', details: '', hint: '' };
const WRITES = new Set(['insert', 'update', 'upsert', 'delete']);
/** Database functions and backend functions that only read. Everything else is blocked in preview. */
const READ_RPCS = new Set(['get_member_display_prefs', 'compute_remind_at']);
const READ_FUNCTIONS = new Set(['calendar-events']);

let refreshTimer: ReturnType<typeof setTimeout> | null = null;

/** A stand-in for a query that never reaches the backend: any chained call returns it, awaiting it gives the error. */
function blocked() {
  const tapped = recentGesture();
  noteBlocked(tapped);
  // Put back anything a screen changed on its own before trying to save.
  if (tapped && !refreshTimer && typeof window !== 'undefined') {
    refreshTimer = setTimeout(() => { refreshTimer = null; if (isPreviewing()) window.dispatchEvent(new Event('perritt-resume')); }, 400);
  }
  const result = Promise.resolve({ data: null, error: PREVIEW_ERROR, count: null, status: 403, statusText: 'Preview only' });
  const chain: any = new Proxy(function () { /* callable placeholder */ }, {
    get(_t, prop) {
      if (prop === 'then') return result.then.bind(result);
      if (prop === 'catch') return result.catch.bind(result);
      if (prop === 'finally') return result.finally.bind(result);
      return () => chain;
    },
  });
  return chain;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function installPreviewGuard(client: any) {
  if (!client || client.__previewGuard) return;
  client.__previewGuard = true;

  const from = client.from.bind(client);
  client.from = (table: string) => {
    const builder = from(table);
    if (!isPreviewing()) return builder;
    return new Proxy(builder, {
      get(target, prop) {
        if (typeof prop === 'string' && WRITES.has(prop)) return () => blocked();
        const value = Reflect.get(target, prop, target);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
  };

  const rpc = client.rpc.bind(client);
  client.rpc = (fn: string, ...rest: unknown[]) => (isPreviewing() && !READ_RPCS.has(fn) ? blocked() : rpc(fn, ...rest));

  // The client builds its functions helper on every access, so guard the accessor itself.
  const getFunctions = () => {
    let proto = client;
    while (proto) {
      const d = Object.getOwnPropertyDescriptor(proto, 'functions');
      if (d) return d.get ? () => d.get!.call(client) : () => d.value;
      proto = Object.getPrototypeOf(proto);
    }
    return () => undefined;
  };
  const functions = getFunctions();
  Object.defineProperty(client, 'functions', {
    configurable: true,
    get() {
      const f = functions();
      if (!f || !isPreviewing()) return f;
      return new Proxy(f, {
        get(target, prop) {
          if (prop === 'invoke') return (name: string, ...rest: unknown[]) => (READ_FUNCTIONS.has(name) ? target.invoke(name, ...rest) : blocked());
          const value = Reflect.get(target, prop, target);
          return typeof value === 'function' ? value.bind(target) : value;
        },
      });
    },
  });

  if (client.auth?.updateUser) {
    const updateUser = client.auth.updateUser.bind(client.auth);
    client.auth.updateUser = (...args: unknown[]) => (isPreviewing() ? blocked() : updateUser(...args));
  }
  if (client.auth?.signInWithPassword) {
    const signIn = client.auth.signInWithPassword.bind(client.auth);
    client.auth.signInWithPassword = (...args: unknown[]) => (isPreviewing() ? blocked() : signIn(...args));
  }
  if (client.auth?.signOut) {
    // Log Out on this device still works in a preview; signing out other devices does not.
    const signOut = client.auth.signOut.bind(client.auth);
    client.auth.signOut = (options?: { scope?: string }) =>
      (isPreviewing() && options?.scope && options.scope !== 'local' ? blocked() : signOut(options));
  }

  // Right after a blocked save, a screen's own "saved" or "couldn't save" message would be wrong: "Preview only" already says it.
  for (const kind of ['error', 'success'] as const) {
    const original = toast[kind];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (toast as any)[kind] = (...args: any[]) => (isPreviewing() && recentlyBlocked() ? 'preview-only' : (original as any)(...args));
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('pointerdown', markGesture, true);
    window.addEventListener('keydown', markGesture, true);
  }
}
