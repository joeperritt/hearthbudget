import { describe, expect, it } from 'vitest';
import { createSupabaseHandler } from '@lovable.dev/mcp-js/stacks/supabase';
import mcp from '@/lib/mcp';

const handler = createSupabaseHandler(mcp, { functionName: 'mcp' });
const call = (headers: Record<string, string> = {}) => handler(new Request('https://project-ref-unset.supabase.co/functions/v1/mcp', {
  method: 'POST',
  headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_overview', arguments: {} } }),
}));

describe('the connector refuses callers who have not signed in', () => {
  it('answers a request without a sign-in with 401 and no data', async () => {
    const res = await call();
    expect(res.status).toBe(401);
    expect(res.headers.get('www-authenticate')).toMatch(/^Bearer/);
    expect(await res.text()).not.toContain('goals');
  });
  it('answers a made-up token with a refusal, never a tool result', async () => {
    const res = await call({ authorization: 'Bearer not-a-real-token' });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(await res.text()).not.toContain('daily_and_monthly');
  });
  it('offers exactly the six read tools and the two write tools', () => {
    const names = (mcp as unknown as { tools: { name: string }[] }).tools.map(t => t.name);
    expect(names).toEqual(['get_overview', 'get_goals', 'get_budget', 'get_todos', 'get_calendar', 'get_focus_history', 'get_recent_briefs', 'post_brief', 'add_reminder']);
  });
});
