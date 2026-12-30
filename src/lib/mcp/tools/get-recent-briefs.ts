import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { recentBriefs } from "../core";
import { nyToday } from "@/lib/habits";
import { openSession, reply } from "../session";

export default defineTool({
  name: "get_recent_briefs",
  title: "Recent briefs",
  description: "Joe's recent morning briefs in short form, newest day first: each day's title, its focus items with whether he checked them off, and its news headlines with their category. Use it to avoid repeating the same stories and focus items day after day.",
  inputSchema: {
    days: z.number().int().min(1).max(14).optional().describe("How many days back to include, counting today. Defaults to 7, at most 14."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ days }, ctx) => {
    const s = await openSession(ctx, "get_recent_briefs");
    return reply(await recentBriefs(s.db, s.userId, nyToday(), days));
  },
});
