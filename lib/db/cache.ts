import { unstable_cache } from 'next/cache';

// Shared cache infrastructure for the public read queries. Split out of queries.ts so the
// per-domain query modules (listing / payouts / snapshots) can share one reviver + one tag.

// ponytail: single tag busts every public read cache from the ingest cron, which is the
// real freshness mechanism — data only changes once a day at ingest. The time-based
// revalidate is just the safety net for a missed tag bust, so it matches the data's daily
// cadence. At 300s it was rewriting every cached query every 5min on access (~288x/day) for
// data that changes once a day, which was a top ISR-write driver. 1 day self-heals a dead cron.
export const CACHE_TAG = 'programs-data';
export const CACHE_REVALIDATE = 86400;
export const PROGRAMS_CACHE_TAG = CACHE_TAG;

// unstable_cache serializes Date → ISO string on cache hit. Walk the return and
// convert ISO-shaped strings back to Date so consumers can call .getTime() etc.
// Mutates in place — the cached object isn't shared across requests in a way
// that matters here (second revive is a no-op since Dates aren't strings).
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
function reviveDates<T>(x: T): T {
  if (x == null || typeof x !== 'object') return x;
  if (Array.isArray(x)) {
    for (let i = 0; i < x.length; i++) {
      const v = x[i];
      if (typeof v === 'string' && ISO_RE.test(v)) x[i] = new Date(v);
      else if (v && typeof v === 'object') reviveDates(v);
    }
    return x;
  }
  for (const k of Object.keys(x as object)) {
    // Never descend into the jsonb blobs. `raw` (upstream record) and `payload` (snapshot) hold
    // arbitrary upstream strings — some can look exactly like ISO datetimes (a scope instruction,
    // a description). Reviving those to Date corrupts them; a later `.toLowerCase()`/`.includes()`
    // on what the caller still believes is a string then throws at render. Real timestamp COLUMNS
    // are always top-level keys, so skipping these two loses no genuine Date.
    if (k === 'raw' || k === 'payload') continue;
    const v = (x as Record<string, unknown>)[k];
    if (typeof v === 'string' && ISO_RE.test(v)) (x as Record<string, unknown>)[k] = new Date(v);
    else if (v && typeof v === 'object') reviveDates(v);
  }
  return x;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function cachedWithDates<Args extends any[], R>(
  fn: (...args: Args) => Promise<R>,
  keys: string[],
  opts: { revalidate: number; tags: string[] },
): (...args: Args) => Promise<R> {
  // ponytail: reviver MUST run AFTER unstable_cache. The cache serializes its
  // return value — Dates become strings in storage. Running revive inside the
  // cached fn only helps the cache-miss path; cache HITs serve raw strings and
  // crash the second visit. Wrapping outside makes every call pay the walk and
  // every call get Dates.
  const cached = unstable_cache(fn, keys, opts);
  return async (...args: Args) => reviveDates(await cached(...args));
}
