import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { focusHistory } from "../core";
import { nyToday } from "@/lib/habits";
import { openSession, reply } from "../session";

export default defineTool({
  name: "get_focus_history",
  title: "Focus history",
  description: "Joe's focus items from recent morning briefs, newest day first, with whether he checked each one off and when. Use it to see what he finished and avoid repeating it.",
  inputSchema: {
    days: z.number().int().min(1).max(30).optional().describe("How many days back to include, counting today. Defaults to 7, at most 30."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ days }, ctx) => {
    const s = await openSession(ctx, "get_focus_history");
    return reply(await focusHistory(s.db, s.userId, nyToday(), days));
  },
});
