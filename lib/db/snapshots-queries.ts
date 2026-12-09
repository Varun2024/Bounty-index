import { db, schema } from './client';
import { eq, desc, gt, inArray } from 'drizzle-orm';
import { diffSnapshots, isEmptyDiff } from '../snapshots';
import { cachedWithDates, CACHE_TAG, CACHE_REVALIDATE } from './cache';
import type { SnapshotPayloadShape, ProgramSnapshot, WatchlistEntry, RecentChange } from './types';

export const getProgramSnapshots = cachedWithDates(
  getProgramSnapshotsUncached,
  ['getProgramSnapshots'],
  { revalidate: CACHE_REVALIDATE, tags: [CACHE_TAG] },
);

async function getProgramSnapshotsUncached(programId: number): Promise<ProgramSnapshot[]> {
  const rows = await db
    .select({
      capturedAt: schema.programSnapshots.capturedAt,
      payload: schema.programSnapshots.payload,
    })
    .from(schema.programSnapshots)
    .where(eq(schema.programSnapshots.programId, programId))
    .orderBy(schema.programSnapshots.capturedAt);
  return rows.map((r) => ({ capturedAt: r.capturedAt, payload: r.payload as SnapshotPayloadShape }));
}

export async function getWatchlist(ids: number[]): Promise<WatchlistEntry[]> {
  if (!ids.length) return [];
  const programs = await db.select().from(schema.programs).where(inArray(schema.programs.id, ids));

  // Snapshots are sparse (only writes when content_hash changes), so fetching all rows for the
  // watched set is cheap. Bucket per program in JS, sort desc by capturedAt, take first two.
  // ponytail: JS-side bucketing. If watchlists grow >100 programs, switch to a window-function query.
  const allSnaps = await db
    .select({
      programId: schema.programSnapshots.programId,
      capturedAt: schema.programSnapshots.capturedAt,
      payload: schema.programSnapshots.payload,
    })
    .from(schema.programSnapshots)
    .where(inArray(schema.programSnapshots.programId, ids))
    .orderBy(desc(schema.programSnapshots.capturedAt));

  const bucket = new Map<number, { latest: SnapshotPayloadShape | null; previous: SnapshotPayloadShape | null; latestAt: Date | null }>();
  for (const row of allSnaps) {
    const entry = bucket.get(row.programId);
    const payload = row.payload as SnapshotPayloadShape;
    if (!entry) {
      bucket.set(row.programId, { latest: payload, previous: null, latestAt: row.capturedAt });
    } else if (!entry.previous) {
      entry.previous = payload;
    }
    // Rows are already ordered DESC; anything after the second snapshot is discarded.
  }

  const byId = new Map(programs.map((p) => [p.id, p]));
  return ids
    .map((id) => byId.get(id))
    .filter((p): p is (typeof programs)[number] => !!p)
    .map((p) => ({
      program: p,
      latest: bucket.get(p.id)?.latest ?? null,
      previous: bucket.get(p.id)?.previous ?? null,
      latestAt: bucket.get(p.id)?.latestAt ?? null,
    }));
}

// One entry per snapshot diff (predecessor → current) where `current.capturedAt` falls inside
// the window. Snapshots are sparse (only written when content_hash changes), so any snapshot in
// the window IS a change — we just need to pair each with its predecessor to compute what
// actually shifted.
export const getRecentChanges = cachedWithDates(
  getRecentChangesUncached,
  ['getRecentChanges'],
  { revalidate: CACHE_REVALIDATE, tags: [CACHE_TAG] },
);

async function getRecentChangesUncached(hoursBack = 168, limit = 200): Promise<RecentChange[]> {
  const cutoff = new Date(Date.now() - hoursBack * 3_600_000);

  // 1. Programs with any snapshot inside the window.
  const affected = await db
    .selectDistinct({ programId: schema.programSnapshots.programId })
    .from(schema.programSnapshots)
    .where(gt(schema.programSnapshots.capturedAt, cutoff));
  if (!affected.length) return [];
  const programIds = affected.map((r) => r.programId);

  // 2. All snapshots for those programs, ordered so we can walk (prev, cur) pairs.
  // ponytail: fetches every snapshot for every affected program. Fine at current scale
  // (~50-200 affected programs × <30 snapshots each). Switch to a window function join
  // if this ever pulls > ~50k rows.
  const snaps = await db
    .select({
      programId: schema.programSnapshots.programId,
      capturedAt: schema.programSnapshots.capturedAt,
      payload: schema.programSnapshots.payload,
    })
    .from(schema.programSnapshots)
    .where(inArray(schema.programSnapshots.programId, programIds))
    .orderBy(schema.programSnapshots.programId, schema.programSnapshots.capturedAt);

  // Only the columns RecentChange consumers actually read. Selecting the whole row pulled the
  // large `raw` source-JSON per program, which pushed the cached result past Next's 2MB
  // unstable_cache ceiling (~7MB) — so it failed to cache and re-queried on every request.
  const programs = await db
    .select({
      id: schema.programs.id,
      name: schema.programs.name,
      platform: schema.programs.platform,
      slug: schema.programs.slug,
      programType: schema.programs.programType,
      offersBounty: schema.programs.offersBounty,
      minBounty: schema.programs.minBounty,
      maxBounty: schema.programs.maxBounty,
      currency: schema.programs.currency,
      safeHarbor: schema.programs.safeHarbor,
      url: schema.programs.url,
    })
    .from(schema.programs)
    .where(inArray(schema.programs.id, programIds));
  const byId = new Map(programs.map((p) => [p.id, p]));

  // 3. Walk consecutive pairs; emit non-empty diffs whose cur.capturedAt is inside the window.
  const out: RecentChange[] = [];
  let currentProgram: number | null = null;
  let prevPayload: SnapshotPayloadShape | null = null;
  for (const s of snaps) {
    if (currentProgram !== s.programId) {
      currentProgram = s.programId;
      prevPayload = null;
    }
    const curPayload = s.payload as SnapshotPayloadShape;
    if (prevPayload && s.capturedAt > cutoff) {
      const diff = diffSnapshots(prevPayload, curPayload);
      if (diff && !isEmptyDiff(diff)) {
        const program = byId.get(s.programId);
        if (program) out.push({ program, capturedAt: s.capturedAt, diff });
      }
    }
    prevPayload = curPayload;
  }

  out.sort((a, b) => b.capturedAt.getTime() - a.capturedAt.getTime());
  return out.slice(0, limit);
}
