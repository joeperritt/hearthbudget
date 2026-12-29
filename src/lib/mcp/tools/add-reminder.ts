import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { addReminder } from "../core";
import { openSession, reply } from "../session";

export default defineTool({
  name: "add_reminder",
  title: "Add reminder",
  description: "Create a to do owned by Joe, tagged as from Claude. When a time is given, Joe gets a push reminder at that time. The same text on the same date is never added twice.",
  inputSchema: {
    text: z.string().min(1).max(300).describe("What to do."),
    due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Due date, YYYY-MM-DD (Eastern). Today or later."),
    due_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().describe("Due time, HH:MM in 24-hour Eastern time. Turns the reminder on."),
    notes: z.string().max(2000).optional().describe("Optional notes."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async (args, ctx) => {
    const s = await openSession(ctx, "add_reminder");
    return reply(await addReminder(s.db, s.userId, args));
  },
});
