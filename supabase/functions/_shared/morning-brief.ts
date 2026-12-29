// The 6:00 push: a posted morning brief replaces the usual summary; never both.
export interface PushPayload { title: string; body: string; url: string }
export interface BriefRow { title: string; body: string }

const plain = (s: string) => s
  .replace(/^\s{0,3}(#{1,6}|[-*+]|\d+[.)]|>)\s+/, '')
  .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/[*_`~]/g, '')
  .trim();

/** Title plus the first line or two of the brief, as plain text. */
export function briefPush(brief: BriefRow): PushPayload {
  const lines = brief.body.split(/\r?\n/).map(plain).filter(Boolean).slice(0, 2);
  let body = lines.join('\n');
  if (body.length > 180) body = `${body.slice(0, 177).trimEnd()}…`;
  return { title: plain(brief.title) || 'Morning brief', body, url: '/?brief=1' };
}

/** A brief for today wins; otherwise the usual summary goes out unchanged. */
export function pickMorningPush(brief: BriefRow | null | undefined, summary: { title: string; body: string } | null): PushPayload | null {
  if (brief && brief.title?.trim() && brief.body?.trim()) return briefPush(brief);
  return summary ? { ...summary, url: '/' } : null;
}
