import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { goalsSection } from "../core";
import { nyToday } from "@/lib/habits";
import { openSession, reply } from "../session";

export default defineTool({
  name: "get_goals",
  title: "Goals",
  description: "Daily and monthly goals with counts against their targets for the week and month of a date (default today, Eastern), handwritten note names for the month, Workouts with its two weekly targets (total and Lifts) and the week's breakdown by type, and 2717 goals with status.",
  inputSchema: { date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Any day in the week or month to report, YYYY-MM-DD. Defaults to today.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ date }, ctx) => {
    const s = await openSession(ctx, "get_goals");
    return reply(await goalsSection(s.db, s.userId, date ?? nyToday()));
  },
});
