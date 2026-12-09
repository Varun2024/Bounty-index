import { db, schema } from './client';
import { eq, sql } from 'drizzle-orm';
import type { ProgramReportStats } from '../reports';

// Total MCP requests served (all-time count of logged calls). Real usage signal for the
// homepage heartbeat. Best-effort: returns 0 on any error (incl. the table not existing
// yet) so a missing mcp_hits never breaks the home page.
export async function mcpTotalRequests(): Promise<number> {
  try {
    const [row] = await db.select({ c: sql<number>`count(*)::int` }).from(schema.mcpHits);
    return row?.c ?? 0;
  } catch {
    return 0;
  }
}

// A random sample of real in-scope identifiers for the hero's data-as-atmosphere backdrop.
// Domain-ish only (contains a dot, reasonable length) so the ghosted text reads as scope.
// Best-effort: [] on error, so the hero falls back to just the glow (never fabricated data).
export async function sampleScopeIdentifiers(limit = 48): Promise<string[]> {
  try {
    const rows = await db
      .select({ id: schema.scopes.identifier })
      .from(schema.scopes)
      .where(
        sql`${schema.scopes.inScope} = true and ${schema.scopes.identifier} like '%.%' and char_length(${schema.scopes.identifier}) between 4 and 48`,
      )
      .orderBy(sql`random()`)
      .limit(limit);
    return rows.map((r) => r.id);
  } catch {
    return [];
  }
}

// Public read-only aggregate. Kept here (not in app/actions/reports.ts which is 'use server')
// so a server-component page can import it without the whole page becoming a server-action
// consumer — which Next.js opts out of static/ISR rendering.
export async function getProgramReportStats(programId: number): Promise<ProgramReportStats> {
  const MIN_STATS_SAMPLE = 3;
  const [row] = await db
    .select({
      count: sql<number>`count(*)::int`,
      waiting: sql<number>`count(*) filter (where ${schema.userReports.firstResponseAt} is null)::int`,
      answered: sql<number>`count(*) filter (where ${schema.userReports.firstResponseAt} is not null)::int`,
      median: sql<number | null>`percentile_cont(0.5) within group (order by extract(epoch from ${schema.userReports.firstResponseAt} - ${schema.userReports.submittedAt}) / 86400) filter (where ${schema.userReports.firstResponseAt} is not null)`,
    })
    .from(schema.userReports)
    .where(eq(schema.userReports.programId, programId));

  const answered = row?.answered ?? 0;
  const median = row?.median ?? null;
  return {
    count: row?.count ?? 0,
    waitingCount: row?.waiting ?? 0,
    medianFirstResponseDays:
      answered >= MIN_STATS_SAMPLE && median !== null ? Math.round(median * 10) / 10 : null,
  };
}
