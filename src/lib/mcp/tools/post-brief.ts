import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { postBrief, type BriefInput } from "../core";
import { openSession, reply } from "../session";

export default defineTool({
  name: "post_brief",
  title: "Post morning brief",
  description: "Save Joe's morning brief for a date; it fills his Today tab. Send date and title, plus any of: summary (1 to 2 sentences), focus (up to 7 things to work on today), news (up to 12 items, each with an http or https link and an optional category such as Markets or Golf; items are grouped by category in the order categories first appear) and body (free text or simple markdown, for older-style briefs). At least one of summary, focus, news or body is needed. One brief per day: posting again for the same date replaces it, and focus items Joe already checked off stay checked when their title is unchanged. Post before 6:00 AM Eastern for the morning notification, which shows the title and the summary (or the first focus item).",
  inputSchema: {
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("The day the brief is for, YYYY-MM-DD (Eastern)."),
    title: z.string().min(1).max(200).describe("Short headline, shown at the top of Today and as the notification title."),
    summary: z.string().max(400).optional().describe("Optional 1 to 2 sentence summary, up to 400 characters. Used in the notification."),
    focus: z.array(z.object({
      title: z.string().min(1).max(140).describe("What to work on, up to 140 characters. Titles must be different from each other."),
      note: z.string().max(200).optional().describe("Optional one-line note, up to 200 characters."),
    })).max(7).optional().describe("Focus items for today, ideally 3 to 5, at most 7. Joe checks them off in the app."),
    news: z.array(z.object({
      headline: z.string().min(1).max(200).describe("Headline, up to 200 characters."),
      why: z.string().min(1).max(300).describe("One line on why it matters, up to 300 characters."),
      source: z.string().min(1).max(80).describe("Source name, for example 'WSJ'."),
      url: z.string().min(1).max(2000).describe("Link to the article. Must start with http:// or https://."),
      category: z.string().max(30).optional().describe("Optional short label, up to 30 characters, for example 'Markets', 'Gamecocks', 'Golf', 'Faith' or 'Local'. Shown above the headline."),
    })).max(12).optional().describe("News items, at most 12. The first 4 show at once; the rest sit behind 'More news'."),
    body: z.string().max(4000).optional().describe("Optional free text or simple markdown, up to 4,000 characters."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  handler: async (args, ctx) => {
    const s = await openSession(ctx, "post_brief");
    return reply(await postBrief(s.db, s.userId, args as BriefInput));
  },
});
