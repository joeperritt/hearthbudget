import { auth, defineMcp } from "@lovable.dev/mcp-js";
import getOverview from "./tools/get-overview";
import getGoals from "./tools/get-goals";
import getBudget from "./tools/get-budget";
import getTodos from "./tools/get-todos";
import getCalendar from "./tools/get-calendar";
import getFocusHistory from "./tools/get-focus-history";
import getRecentBriefs from "./tools/get-recent-briefs";
import postBrief from "./tools/post-brief";
import addReminder from "./tools/add-reminder";

// Vite inlines the stable project ref at build time.
const projectRef = import.meta.env['VITE_SUPABASE_PROJECT_ID'] ?? "project-ref-unset";

export default defineMcp({
  name: "keeper-budget",
  title: "Keeper Budget",
  version: "0.4.0",
  instructions: "Perritt, Joe's family app. Read today's overview, goals, budget summaries, to dos, calendar and recent focus items with their done status (get_focus_history), and recent briefs with their news headlines (get_recent_briefs) so stories are not repeated. The only things that can be saved are the morning brief with its focus and news (post_brief) and a to do with an optional reminder (add_reminder). All dates and times are America/New_York.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [getOverview, getGoals, getBudget, getTodos, getCalendar, getFocusHistory, getRecentBriefs, postBrief, addReminder],
});
