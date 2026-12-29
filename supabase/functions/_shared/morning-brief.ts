// The 6:00 push: a posted morning brief replaces the usual summary; never both.
export interface PushPayload { title: string; body: string; url: string }
export interface BriefRow { title: string; body?: string | null; summary?: string | null; focus?: unknown }

const plain = (s: string) => s
  .replace(/^\s{0,3}(#{1,6}|[-*+]|\d+[.)]|>)\s+/, '')
  .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/[*_`~]/g, '')
  .trim();

const firstFocus = (focus: unknown) => {
  const first = Array.isArray(focus) ? (focus[0] as { title?: unknown } | undefined) : undefined;
  return typeof first?.title === 'string' ? first.title.trim() : '';
};

/** What the push says under the title: the summary, else the first focus item, else the first line or two of the text. */
function briefLine(brief: BriefRow) {
  const summary = plain(brief.summary ?? '');
  if (summary) return summary;
  const focus = plain(firstFocus(brief.focus));
  if (focus) return focus;
  return (brief.body ?? '').split(/\r?\n/).map(plain).filter(Boolean).slice(0, 2).join('\n');
}

/** Title plus the summary (or first focus item), as plain text. Tapping it opens the Today tab. */
export function briefPush(brief: BriefRow): PushPayload {
  let body = briefLine(brief);
  if (body.length > 180) body = `${body.slice(0, 177).trimEnd()}…`;
  return { title: plain(brief.title) || 'Morning brief', body, url: '/?brief=1' };
}

/** A brief for today wins; otherwise the usual summary goes out unchanged. */
export function pickMorningPush(brief: BriefRow | null | undefined, summary: { title: string; body: string } | null): PushPayload | null {
  if (brief && brief.title?.trim() && briefLine(brief)) return briefPush(brief);
  return summary ? { ...summary, url: '/' } : null;
}
