import { defineTool } from "@lovable.dev/mcp-js";
import { budgetSection } from "../core";
import { openSession, reply } from "../session";

export default defineTool({
  name: "get_budget",
  title: "Budget summary",
  description: "Budget home numbers for the current budget month: each bucket group (Joe, Household, Misc Giving) with category names and amounts left or over, Fixed left to pay, and the count of unassigned transactions. Summaries only; no accounts, balances or transactions.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    const s = await openSession(ctx, "get_budget");
    return reply(await budgetSection(s.db, s.userId));
  },
});
