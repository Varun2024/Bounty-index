import { db, schema } from './client';
import { eq, desc, sql } from 'drizzle-orm';
import { AGGREGATE_MIN_N } from '../disclosed';
import { bucketize } from '../payout-buckets';
import { cachedWithDates, CACHE_TAG, CACHE_REVALIDATE } from './cache';

// Columns the "Real payouts" card needs — deliberately omits the heavy jsonb payload (the report
// URL is rebuilt from external_id). Newest first; the card re-sorts amount-bearing rows by value.
export interface DisclosedReportRow {
  externalId: string;
  bountyAmount: number | null;
  currency: string | null;
  disclosedAt: Date;
  severity: string | null;
  title: string | null;
}

export const getDisclosedReports = cachedWithDates(
  getDisclosedReportsUncached,
  ['getDisclosedReports'],
  { revalidate: CACHE_REVALIDATE, tags: [CACHE_TAG] },
);

async function getDisclosedReportsUncached(programId: number): Promise<DisclosedReportRow[]> {
  return db
    .select({
      externalId: schema.disclosedReports.externalId,
      bountyAmount: schema.disclosedReports.bountyAmount,
      currency: schema.disclosedReports.currency,
      disclosedAt: schema.disclosedReports.disclosedAt,
      severity: schema.disclosedReports.severity,
      title: schema.disclosedReports.title,
    })
    .from(schema.disclosedReports)
    .where(eq(schema.disclosedReports.programId, programId))
    .orderBy(desc(schema.disclosedReports.disclosedAt))
    .limit(2000); // bound the cached row set; newest-first, and no program is remotely near this.
}

export interface PayoutDistribution {
  counts: number[]; // one per PAYOUT_BANDS, aligned
  n: number; // disclosed USD amounts in the corpus
  median: number | null;
  programs: number; // distinct mapped programs contributing an amount
}

// Corpus-wide payout distribution for the home "what they actually pay" chart. USD-only, amount>0,
// to match the per-program histogram. Cached + revived like the other reads; throws on DB failure
// (the home page catches → the section just doesn't render, no fake numbers).
export const disclosedPayoutDistribution = cachedWithDates(
  async (): Promise<PayoutDistribution> => {
    const rows = await db
      .select({ amt: schema.disclosedReports.bountyAmount, pid: schema.disclosedReports.programId })
      .from(schema.disclosedReports)
      .where(
        sql`${schema.disclosedReports.bountyAmount} IS NOT NULL AND ${schema.disclosedReports.bountyAmount} > 0 AND (${schema.disclosedReports.currency} IS NULL OR upper(${schema.disclosedReports.currency}) = 'USD')`,
      );
    const amts = rows
      .map((r) => r.amt)
      .filter((n): n is number => typeof n === 'number')
      .sort((a, b) => a - b);
    const n = amts.length;
    const median = n === 0 ? null : n % 2 ? amts[(n - 1) / 2] : Math.round((amts[n / 2 - 1] + amts[n / 2]) / 2);
    const programs = new Set(rows.map((r) => r.pid).filter((p): p is number => p != null)).size;
    return { counts: bucketize(amts), n, median, programs };
  },
  ['disclosedPayoutDistribution'],
  { revalidate: CACHE_REVALIDATE, tags: [CACHE_TAG] },
);

export interface RealPayoutRankRow {
  name: string;
  platform: string;
  slug: string;
  median: number; // USD, disclosed-report median
  top: number; // USD, single highest disclosed amount
  n: number; // disclosed USD amounts for this program
}

export interface RealPayoutsReport {
  rows: RealPayoutRankRow[]; // programs at the aggregate tier, sorted by median desc
  spanFrom: Date | null; // earliest / latest amount-bearing disclosure in the corpus
  spanTo: Date | null;
}

// Powers the /payouts report: programs ranked by what they ACTUALLY pay (disclosed-report median),
// only at the aggregate tier (n >= AGGREGATE_MIN_N) so no thin sample poses as a stat. USD-only,
// amount>0, matching disclosedPayoutDistribution + lib/disclosed.ts. Fetch-then-group in JS mirrors
// the distribution query — the amount-bearing corpus is small (~1.8k rows) and joins to programs once.
export const realPayoutsReport = cachedWithDates(
  async (): Promise<RealPayoutsReport> => {
    const rows = await db
      .select({
        amt: schema.disclosedReports.bountyAmount,
        at: schema.disclosedReports.disclosedAt,
        name: schema.programs.name,
        platform: schema.programs.platform,
        slug: schema.programs.slug,
      })
      .from(schema.disclosedReports)
      .innerJoin(schema.programs, eq(schema.disclosedReports.programId, schema.programs.id))
      .where(
        sql`${schema.disclosedReports.bountyAmount} IS NOT NULL AND ${schema.disclosedReports.bountyAmount} > 0 AND (${schema.disclosedReports.currency} IS NULL OR upper(${schema.disclosedReports.currency}) = 'USD')`,
      );

    const byProgram = new Map<string, { meta: { name: string; platform: string; slug: string }; amts: number[] }>();
    let spanFrom: Date | null = null;
    let spanTo: Date | null = null;
    for (const r of rows) {
      if (typeof r.amt !== 'number') continue;
      const key = `${r.platform}/${r.slug}`;
      let e = byProgram.get(key);
      if (!e) {
        e = { meta: { name: r.name, platform: r.platform, slug: r.slug }, amts: [] };
        byProgram.set(key, e);
      }
      e.amts.push(r.amt);
      if (r.at) {
        if (!spanFrom || r.at < spanFrom) spanFrom = r.at;
        if (!spanTo || r.at > spanTo) spanTo = r.at;
      }
    }

    const ranked: RealPayoutRankRow[] = [];
    for (const { meta, amts } of byProgram.values()) {
      if (amts.length < AGGREGATE_MIN_N) continue;
      const asc = [...amts].sort((a, b) => a - b);
      const n = asc.length;
      const median = n % 2 ? asc[(n - 1) / 2] : Math.round((asc[n / 2 - 1] + asc[n / 2]) / 2);
      ranked.push({ ...meta, median, top: asc[n - 1], n });
    }
    ranked.sort((a, b) => b.median - a.median || b.n - a.n);
    return { rows: ranked, spanFrom, spanTo };
  },
  ['realPayoutsReport'],
  { revalidate: CACHE_REVALIDATE, tags: [CACHE_TAG] },
);
