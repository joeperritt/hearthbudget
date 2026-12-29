# src/lib/mcp: the Claude connector

- The Claude connector is authored in src/lib/mcp (SDK-generated supabase/functions/mcp, never hand-edited; shipped by publishing), signed in through OAuth as the caller; every tool goes through openSession → claude_begin_call (admin-only claude_connections switch + call log) and core.ts reads with the caller's own access rules, filtering to the caller's and shared rows — so there is no shared secret, no service-role access, and nothing personal to the other person can leave.
- The morning push picks its content in _shared/morning-brief.ts (today's morning_briefs row for that user, else the usual summary) — so one push goes out either way and people without briefs are unchanged.
