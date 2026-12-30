/** The morning brief's shape, shared by the Today screen and the Claude connection. */
export interface FocusItem { title: string; note?: string }
export interface NewsItem { headline: string; why: string; source: string; url: string; category?: string }
export interface MorningBrief {
  id: string; brief_date: string; title: string; body: string; summary: string | null;
  focus: FocusItem[]; news: NewsItem[];
  /** Checked-off focus items: normalized title -> when it was checked. */
  focus_done: Record<string, string>;
  posted_at: string | null;
}

export const focusKey = (title: string) => title.trim().toLowerCase();

/** A link is only ever opened when it is a plain http(s) address. */
export function safeUrl(u: unknown): string | null {
  if (typeof u !== 'string') return null;
  try {
    const x = new URL(u.trim());
    return x.protocol === 'http:' || x.protocol === 'https:' ? x.href : null;
  } catch { return null; }
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Turns a stored row (or an older cached one without the structured fields) into a brief. */
export function normalizeBrief(row: Record<string, unknown>): MorningBrief {
  const focus = (Array.isArray(row.focus) ? row.focus : [])
    .map(f => ({ title: str((f as Record<string, unknown>)?.title), note: str((f as Record<string, unknown>)?.note) }))
    .filter(f => f.title).map(f => (f.note ? f : { title: f.title }));
  const news = (Array.isArray(row.news) ? row.news : [])
    .map(n => { const r = (n ?? {}) as Record<string, unknown>; const category = str(r.category); const item = { headline: str(r.headline), why: str(r.why), source: str(r.source), url: str(r.url) }; return category ? { ...item, category } : item; })
    .filter(n => n.headline);
  const done: Record<string, string> = {};
  if (row.focus_done && typeof row.focus_done === 'object' && !Array.isArray(row.focus_done))
    for (const [k, v] of Object.entries(row.focus_done as Record<string, unknown>)) if (typeof v === 'string') done[k] = v;
  return {
    id: String(row.id), brief_date: String(row.brief_date), title: str(row.title), body: str(row.body),
    summary: str(row.summary) || null, focus, news, focus_done: done,
    posted_at: typeof row.posted_at === 'string' ? row.posted_at : null,
  };
}

export const focusDoneAt = (b: Pick<MorningBrief, 'focus_done'>, title: string) => b.focus_done[focusKey(title)] ?? null;
export const focusDoneCount = (b: Pick<MorningBrief, 'focus' | 'focus_done'>) => b.focus.filter(f => focusDoneAt(b, f.title)).length;

/** A brief with focus or news is laid out from those; its long text then sits behind "Full brief". */
export const isStructured = (b: Pick<MorningBrief, 'focus' | 'news'>) => b.focus.length > 0 || b.news.length > 0;

/** News with each category's items kept together, categories in the order they first arrive. */
export function groupNews<T extends { category?: string }>(news: T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const n of news) {
    const key = (n.category ?? '').trim().toLowerCase();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(n);
  }
  return [...groups.values()].flat();
}

/** How many news items show before "More news". */
export const NEWS_SHOWN = 4;

/** Home's one-line pointer to the Today tab: "4 focus · 3 news", or the title for a text-only brief. */
export function todayLine(b: Pick<MorningBrief, 'focus' | 'news' | 'title'>) {
  const parts = [b.focus.length ? `${b.focus.length} focus` : '', b.news.length ? `${b.news.length} news` : ''].filter(Boolean);
  return parts.join(' · ') || b.title;
}

/** "5:21 AM", Eastern. */
export function fmtPosted(iso: string | null) {
  if (!iso || Number.isNaN(Date.parse(iso))) return null;
  return new Date(iso).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
}
