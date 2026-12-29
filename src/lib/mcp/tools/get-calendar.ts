import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { calendarSection } from "../core";
import { nyToday } from "@/lib/habits";
import { openSession, reply } from "../session";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export default defineTool({
  name: "get_calendar",
  title: "Calendar",
  description: "Events on Joe's and shared calendars, including the view-only work calendar, for a date range (default today through the next 7 days). Titles and times only, in Eastern time.",
  inputSchema: {
    from: day.optional().describe("First day, YYYY-MM-DD. Defaults to today."),
    to: day.optional().describe("Last day, YYYY-MM-DD. Defaults to 7 days from today."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ from, to }, ctx) => {
    const s = await openSession(ctx, "get_calendar");
    return reply(await calendarSection(s.db, s.userId, nyToday(), s.loadEvents, { from, to }));
  },
});
