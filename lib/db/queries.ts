// Barrel for the public read queries. The implementation was split by domain (listing / payouts /
// snapshots / breaker-core / cache-core) to stay under the file-size ceiling; every call site keeps
// importing from '@/lib/db/queries' unchanged.
//
//   cache.ts             — revive + cachedWithDates + the shared cache tag
//   breaker.ts           — DB-degraded circuit breaker + fallback wiring (isDbDegraded, degradable)
//   listing.ts           — program listing, search, lookups, platform aggregates, degradable exports
//   payouts.ts           — disclosed-report rows, payout distribution, /payouts ranking
//   snapshots-queries.ts — snapshot history, watchlist, recent-change diffs
//   misc.ts              — one-off best-effort aggregates (mcp hits, hero sample, report stats)

export { PROGRAMS_CACHE_TAG } from './cache';
export { isDbDegraded } from './breaker';

export * from './listing';
export * from './payouts';
export * from './snapshots-queries';
export * from './misc';

// Re-export the shared types so callers can keep importing them from '@/lib/db/queries'.
export type {
  ProgramFilters,
  SnapshotPayloadShape,
  ProgramSnapshot,
  WatchlistEntry,
  RecentChange,
  SimilarProgram,
} from './types';
