import { defineTool } from "@lovable.dev/mcp-js";
import { overviewSection } from "../core";
import { openSession, reply } from "../session";

export default defineTool({
  name: "get_overview",
  title: "Today's overview",
  description: "One compact summary for today (Eastern time): goal progress this week and month, 2717 goals with status, Budget home numbers, to dos (overdue, today, next 7 days) and the calendar for today plus the next 7 days.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    const s = await openSession(ctx, "get_overview");
    return reply(await overviewSection(s.db, s.userId, s.loadEvents));
  },
});
