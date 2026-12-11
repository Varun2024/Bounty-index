// Discord v2 — filter-subscription delivery. Runs at the cron tail after deliverDiscordAlerts.
//
// A filter-sub is a predicate (structured ProgramFilters), not a fixed program. Each run we match
// every active sub against this run's changed + new programs using the SAME WHERE builder the
// /programs page uses (matchProgramsByFilter), then deliver ONE digest per webhook URL. Digest is
// mandatory, not cosmetic: a single sub can match dozens of programs on a big ingest day, and one
// POST per match would blow the Vercel 300s cron cap. See docs/plans/PLAN_DISCORD_V2.md.
//
// Idempotency rides on the snapshot-derived candidate set: a cron re-invocation computes empty
// changed/new sets (ingest is hash-short-circuited, firstSeenAt is now < the later sinceTime), so
// nothing re-delivers. The per-sub last_delivered_at guard is belt-and-suspenders within a run.

import { desc, eq, gt, inArray, isNull } from 'drizzle-orm';
import { db, schema } from '../db/client';
import { diffSnapshots, isEmptyDiff, type SnapshotDiff } from '../snapshots';
import type { SnapshotPayloadShape } from '../db/types';
import { matchProgramsByFilter } from '../db/listing';
import { sanitizeFilterJson, filterToParams } from '../discord-filter';
import { formatDigestEmbed, postDiffToWebhook, type DigestProgram } from '../discord';
import { platformLabel } from '../format';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://bountyindex.in';
const PER_URL_SPACING_MS = 50;
// Cap programs considered per sub per run. A legitimate filter matches a handful of changes a day;
// a cap this high only bites a pathological firehose, which addFilterSub already rejects at create.
const MATCH_PAGE_SIZE = 100;

export interface FilterDeliveryReport {
  activeSubs: number;
  matchedSubs: number;
  webhooksPosted: number;
  ok: number;
  broken: number;
  retryable: number;
}

type FilterSubRow = typeof schema.discordFilterSubs.$inferSelect;
interface MatchItem extends DigestProgram {
  id: number;
}
interface SubMatch {
  sub: FilterSubRow;
  items: MatchItem[];
  viewUrl: string;
}

function detailUrl(platform: string, slug: string): string {
  return `${SITE_URL}/programs/${encodeURIComponent(platform)}/${slug.split('/').map(encodeURIComponent).join('/')}`;
}

function summarizeDiff(diff: SnapshotDiff): string {
  const parts: string[] = [];
  if (diff.added.length) parts.push(`+${diff.added.length} added`);
  if (diff.removed.length) parts.push(`−${diff.removed.length} removed`);
  if (diff.rewardDelta) parts.push('reward changed');
  if (diff.safeHarborChanged) parts.push('safe harbor changed');
  if (diff.bountyTransition) parts.push(diff.bountyTransition.to ? 'now pays cash' : 'dropped bounty');
  if (diff.statusChange) parts.push('status changed');
  return parts.join(' · ') || 'changed';
}

export async function deliverFilterAlerts(sinceTime: Date): Promise<FilterDeliveryReport> {
  const report: FilterDeliveryReport = { activeSubs: 0, matchedSubs: 0, webhooksPosted: 0, ok: 0, broken: 0, retryable: 0 };

  // 1. Any active filter-subs at all? Short-circuit if not (the common case).
  const subs = await db.select().from(schema.discordFilterSubs).where(isNull(schema.discordFilterSubs.brokenAt));
  report.activeSubs = subs.length;
  if (subs.length === 0) return report;

  // 2. This run's changed programs (non-empty diff) and newly-seen programs.
  const freshSnaps = await db
    .select({ programId: schema.programSnapshots.programId, capturedAt: schema.programSnapshots.capturedAt })
    .from(schema.programSnapshots)
    .where(gt(schema.programSnapshots.capturedAt, sinceTime));

  const latestPerProgram = new Map<number, Date>();
  for (const s of freshSnaps) {
    const prev = latestPerProgram.get(s.programId);
    if (!prev || s.capturedAt > prev) latestPerProgram.set(s.programId, s.capturedAt);
  }

  const changedDiffById = new Map<number, SnapshotDiff>();
  for (const programId of latestPerProgram.keys()) {
    const pair = await db
      .select({ payload: schema.programSnapshots.payload })
      .from(schema.programSnapshots)
      .where(eq(schema.programSnapshots.programId, programId))
      .orderBy(desc(schema.programSnapshots.capturedAt))
      .limit(2);
    if (pair.length < 2) continue; // first-ever snapshot handled via newIds below
    const diff = diffSnapshots(pair[1].payload as SnapshotPayloadShape, pair[0].payload as SnapshotPayloadShape);
    if (diff && !isEmptyDiff(diff)) changedDiffById.set(programId, diff);
  }

  const newRows = await db
    .select({ id: schema.programs.id })
    .from(schema.programs)
    .where(gt(schema.programs.firstSeenAt, sinceTime));
  const newIdSet = new Set(newRows.map((r) => r.id));

  const changedIds = [...changedDiffById.keys()];
  const allIds = [...new Set([...changedIds, ...newIdSet])];
  if (allIds.length === 0) return report; // nothing happened this run

  // 3. Match each sub against its candidate set via the shared WHERE builder.
  const subMatches: SubMatch[] = [];
  for (const sub of subs) {
    // Idempotency: already delivered in this run window.
    if (sub.lastDeliveredAt && sub.lastDeliveredAt >= sinceTime) continue;

    const filter = sanitizeFilterJson(sub.filterJson);
    if (!filter) continue; // corrupt row — skip rather than match everything

    const candidateIds = sub.newOnly ? [...newIdSet] : allIds;
    if (candidateIds.length === 0) continue;

    const result = await matchProgramsByFilter({ ...filter, ids: candidateIds, pageSize: MATCH_PAGE_SIZE });
    if (result.rows.length === 0) continue;

    const items: MatchItem[] = result.rows.map((row) => {
      const isNew = newIdSet.has(row.id);
      const diff = changedDiffById.get(row.id);
      return {
        id: row.id,
        name: row.name,
        platformLabel: platformLabel(row.platform),
        url: detailUrl(row.platform, row.slug),
        isNew,
        summary: isNew ? undefined : diff ? summarizeDiff(diff) : 'changed',
      };
    });
    subMatches.push({ sub, items, viewUrl: `${SITE_URL}/programs?${filterToParams(filter).toString()}` });
  }
  report.matchedSubs = subMatches.length;
  if (subMatches.length === 0) return report;

  // 4. Group by webhook URL; merge matches across a URL's subs (dedupe by program id). One POST each.
  const byUrl = new Map<string, SubMatch[]>();
  for (const sm of subMatches) {
    const list = byUrl.get(sm.sub.webhookUrl) ?? [];
    list.push(sm);
    byUrl.set(sm.sub.webhookUrl, list);
  }

  for (const [url, group] of byUrl) {
    const merged = new Map<number, MatchItem>();
    for (const sm of group) {
      for (const item of sm.items) {
        const existing = merged.get(item.id);
        if (!existing) merged.set(item.id, item);
        else merged.set(item.id, { ...existing, isNew: existing.isNew || item.isNew, summary: existing.summary ?? item.summary });
      }
    }
    const programs = [...merged.values()];
    const first = group[0];
    const embed = formatDigestEmbed(programs, { label: first.sub.label, viewUrl: first.viewUrl });

    const res = await postDiffToWebhook(url, embed);
    report.webhooksPosted++;
    const subIds = group.map((sm) => sm.sub.id);
    if (res.ok) {
      report.ok++;
      await db.update(schema.discordFilterSubs).set({ lastDeliveredAt: new Date() }).where(inArray(schema.discordFilterSubs.id, subIds));
    } else if (res.broken) {
      report.broken++;
      await db.update(schema.discordFilterSubs).set({ brokenAt: new Date() }).where(inArray(schema.discordFilterSubs.id, subIds));
    } else if (res.retryable) {
      report.retryable++;
      // Leave rows untouched — next cron retries.
    }
    await new Promise((r) => setTimeout(r, PER_URL_SPACING_MS));
  }

  return report;
}
