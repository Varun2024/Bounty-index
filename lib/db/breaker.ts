import { cachedWithDates, CACHE_TAG, CACHE_REVALIDATE } from './cache';

// Read-only fallback + circuit breaker for the public read paths. Split out of queries.ts; the
// breaker state is module-level and per-instance, so keeping it in one module keeps that single
// source of truth obvious.
//
// Read-only fallback: on any DB error (Neon quota, cold-start timeout, credential drift),
// serve reconstructed data from arkadiyt/bounty-targets-data so the site stays browsable.
// Only wraps read paths that can be rebuilt from upstream; snapshot-history features
// (whats-new, feed's firstSeenAt) and per-user tables intentionally still throw.
//
// Circuit breaker: after 3 consecutive failures, skip the DB for 5min and go straight to
// fallback. During a Neon quota outage every request otherwise pays for a doomed round-trip.
// ponytail: module-level state, per-instance. Serverless spawns many instances → each trips
// independently, which is fine — the breaker's job is p95, not global coordination.
const BREAKER_THRESHOLD = 3;
const BREAKER_COOLDOWN_MS = 5 * 60 * 1000;
let breakerFailures = 0;
let breakerOpenedAt = 0;

export function isDbDegraded(): boolean {
  return breakerOpenedAt > 0 && Date.now() - breakerOpenedAt < BREAKER_COOLDOWN_MS;
}

// Only infra-class failures (Neon down / quota / network) should open the breaker. A code or SQL
// bug (a bad column, a syntax error) must NOT — opening the breaker on it would serve stale
// fallback for 5min and hide the bug. Non-infra errors still fall back for the request (no 500),
// but every request keeps retrying + logging so the bug stays visible and clears the instant it's fixed.
function isInfraError(err: unknown): boolean {
  const m = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    m.includes('fetch failed') || m.includes('econnrefused') || m.includes('etimedout') ||
    m.includes('timeout') || m.includes('network') || m.includes('quota') ||
    m.includes('rate limit') || m.includes('too many connections') || m.includes('connection') ||
    m.includes('429') || m.includes('502') || m.includes('503') || m.includes('504')
  );
}

async function withFallback<T>(primary: () => Promise<T>, fallback: () => Promise<T>, label: string): Promise<T> {
  if (isDbDegraded()) return fallback();
  try {
    const result = await primary();
    breakerFailures = 0;
    breakerOpenedAt = 0;
    return result;
  } catch (err) {
    if (isInfraError(err)) {
      breakerFailures++;
      if (breakerFailures >= BREAKER_THRESHOLD) breakerOpenedAt = Date.now();
    } else {
      console.error(`[db-fallback] ${label} → NON-INFRA error (breaker NOT tripped):`, err instanceof Error ? (err.stack ?? err.message) : err);
    }
    console.error(`[db-fallback] ${label} → upstream:`, err instanceof Error ? err.message : err);
    return fallback();
  }
}

// --- Public read exports: DB first, upstream fallback on any failure. ---
// Each wrapped in unstable_cache so repeated page views don't re-hit the DB.
// Ingest cron busts via revalidateTag(PROGRAMS_CACHE_TAG) after writes.
// Degraded reads bypass the cache. unstable_cache persists whatever withFallback returns, so a
// fallback result produced during an outage would be cached as if it were real DB data and served
// for up to CACHE_REVALIDATE after the DB recovered. Once the breaker is open we skip the cache and
// serve fresh fallback directly (which has its own in-memory store + Next fetch cache, so it's
// cheap) — nothing stale is ever written. Healthy path is unchanged: the cached DB read.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function degradable<Args extends any[], R>(
  dbFn: (...a: Args) => Promise<R>,
  fbFn: (...a: Args) => Promise<R>,
  keys: string[],
  label: string,
): (...a: Args) => Promise<R> {
  const cached = cachedWithDates(
    (...a: Args) => withFallback(() => dbFn(...a), () => fbFn(...a), label),
    keys,
    { revalidate: CACHE_REVALIDATE, tags: [CACHE_TAG] },
  );
  return (...a: Args) => (isDbDegraded() ? fbFn(...a) : cached(...a));
}
