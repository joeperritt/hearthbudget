// A tapped morning-brief push opens the app with ?brief=1. The link is captured once at
// startup (or from a service worker message when the app was already open), the URL is
// cleaned right away, and the Morning brief card on Home opens once for it.
const EVENT = 'perritt-brief-link';
let pending = false;

export const isBriefLink = (search: string) => new URLSearchParams(search).has('brief');

/** Call once at startup, before React renders. */
export function captureBriefLink() {
  if (isBriefLink(window.location.search)) {
    pending = true;
    const q = new URLSearchParams(window.location.search);
    q.delete('brief');
    window.history.replaceState(null, '', `${window.location.pathname}${q.size ? `?${q}` : ''}${window.location.hash}`);
  }
  navigator.serviceWorker?.addEventListener('message', (e: MessageEvent) => {
    const data = e.data as { type?: string; url?: string } | null;
    if (data?.type !== 'open-url' || !data.url) return;
    try {
      if (isBriefLink(new URL(data.url, window.location.origin).search)) { pending = true; window.dispatchEvent(new CustomEvent(EVENT)); }
    } catch { /* ignore */ }
  });
}

export const peekBriefLink = () => pending;
export function takeBriefLink() { const p = pending; pending = false; return p; }
export function onBriefLink(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}
