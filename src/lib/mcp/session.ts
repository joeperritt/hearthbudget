import { ToolError, type ToolContext } from "@lovable.dev/mcp-js";
import { supabaseForUser, supabaseProjectUrl, supabasePublishableKey } from "./supabase";
import { beginCall, type CalendarEvent, type EventLoader } from "./core";

/** The verified caller, their database client, and a logged, switched-on connection. */
export async function openSession(ctx: ToolContext, tool: string) {
  const userId = ctx.isAuthenticated() ? ctx.getUserId() : null;
  if (!userId) throw new ToolError("Not signed in.");
  const db = supabaseForUser(ctx);
  await beginCall(db, tool);
  const token = ctx.getToken()!;
  // Calendar events come from the app's own calendar reader, called as the same signed-in person.
  const loadEvents: EventLoader = async (from, to) => {
    const res = await fetch(`${supabaseProjectUrl()}/functions/v1/calendar-events`, {
      method: "POST", signal: ctx.signal,
      headers: { Authorization: `Bearer ${token}`, apikey: supabasePublishableKey(), "Content-Type": "application/json" },
      body: JSON.stringify({ from, to }),
    });
    if (!res.ok) { await res.text(); throw new Error("calendar unavailable"); }
    const json = (await res.json()) as { events?: CalendarEvent[] };
    return json.events ?? [];
  };
  return { db, userId, loadEvents };
}

export const reply = <T extends Record<string, unknown>>(data: T) => ({
  content: [{ type: "text" as const, text: JSON.stringify(data) }],
  structuredContent: data,
});
