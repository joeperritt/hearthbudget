import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { todosSection } from "../core";
import { nyToday } from "@/lib/habits";
import { openSession, reply } from "../session";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export default defineTool({
  name: "get_todos",
  title: "To dos",
  description: "Joe's and Family open to dos: overdue, due today and upcoming within a date range (default today through the next 7 days), with times, notes and whether Claude added them.",
  inputSchema: {
    from: day.optional().describe("First due date to include, YYYY-MM-DD. Defaults to today."),
    to: day.optional().describe("Last due date to include, YYYY-MM-DD. Defaults to 7 days from today."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ from, to }, ctx) => {
    const s = await openSession(ctx, "get_todos");
    return reply(await todosSection(s.db, s.userId, nyToday(), { from, to }));
  },
});
