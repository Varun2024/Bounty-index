import type { SnapshotDiff } from '../snapshots';
import type { programs } from './schema';

// Filters accepted by listPrograms + its fallback.
export interface ProgramFilters {
  q?: string;
  platform?: string[];
  assetType?: string[];
  programType?: string; // bounty | vdp | all
  minReward?: number;
  hasBounty?: boolean;
  safeHarbor?: boolean; // true = only programs with confirmed safe harbor (full or partial)
  hasDisclosed?: boolean; // true = only programs with >= AGGREGATE_MIN_N disclosed payout amounts (a real median)
  // Internal (not a URL param): the /programs page sets this so each row carries its disclosed median
  // for display. Other callers leave it off to skip the per-row subquery cost.
  withDisclosed?: boolean;
  sort?: 'newest' | 'reward' | 'name' | 'opportunity' | 'disclosed';
  page?: number;
  pageSize?: number;
  // Internal (not a URL param): restrict results to these program ids. Used by Discord v2
  // filter-sub matching to run the same WHERE builder against only this run's changed/new
  // programs. Empty/undefined means no restriction.
  ids?: number[];
}

// Shape of the payload we write in lib/ingest/bounty-targets.ts::buildSnapshotPayload.
// Defined as a stand-alone interface (not derived from an ingest export) so this file stays
// free of ingest coupling.
export interface SnapshotPayloadShape {
  name: string;
  url: string;
  handle: string | null;
  programType: string;
  offersBounty: boolean;
  offersSwag: boolean;
  managed: boolean;
  minBounty: number | null;
  maxBounty: number | null;
  currency: string;
  submissionState: string | null;
  safeHarbor: string | null;
  scopeCount: number;
  inScopeCount: number;
  scopeIdentifiers: string[];
}

// Full snapshot history for a single program, oldest → newest.
export interface ProgramSnapshot {
  capturedAt: Date;
  payload: SnapshotPayloadShape;
}

// Watchlist entry: program + its two most recent snapshot payloads for diff computation.
export interface WatchlistEntry {
  program: typeof programs.$inferSelect;
  latest: SnapshotPayloadShape | null;
  previous: SnapshotPayloadShape | null;
  latestAt: Date | null;
}

// One entry per snapshot diff (predecessor → current) where cur.capturedAt is inside the window.
// `program` is deliberately narrowed to the fields consumers (whats-new, reward-changes, their
// RSS feeds, and the MCP whats_new tool) read — NOT the full row, whose `raw` column made the
// cached result exceed Next's 2MB unstable_cache limit.
export interface RecentChange {
  program: Pick<
    typeof programs.$inferSelect,
    'id' | 'name' | 'platform' | 'slug' | 'programType' | 'offersBounty' | 'minBounty' | 'maxBounty' | 'currency' | 'safeHarbor' | 'url'
  >;
  capturedAt: Date;
  diff: SnapshotDiff;
}

// Similar-program result, ranked by count of shared in-scope identifiers.
export interface SimilarProgram {
  program: typeof programs.$inferSelect;
  overlap: number;
}
