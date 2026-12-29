import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { postBrief } from "../core";
import { openSession, reply } from "../session";

export default defineTool({
  name: "post_brief",
  title: "Post morning brief",
  description: "Save Joe's morning brief for a date. Plain text or simple markdown, up to 4,000 characters. One per day: posting again for the same date replaces it. Post before 6:00 AM Eastern for it to be used in the morning notification.",
  inputSchema: {
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("The day the brief is for, YYYY-MM-DD (Eastern)."),
    title: z.string().min(1).max(200).describe("Short headline, shown as the notification title."),
    body: z.string().min(1).max(4000).describe("The brief. The first line or two appear in the notification."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async (args, ctx) => {
    const s = await openSession(ctx, "post_brief");
    return reply(await postBrief(s.db, s.userId, args));
  },
});
