// Discord v2 filter-subscription model. A filter-sub stores a *predicate* (a subset of
// ProgramFilters) instead of a fixed program; the cron matches it against each run's changed /
// new programs via the same WHERE builder the /programs page uses. See docs/plans/PLAN_DISCORD_V2.md.
//
// ponytail: pure functions, self-checkable. The only trust-boundary concern is sanitizeFilterJson,
// which must never trust the JSON a server action receives (it becomes a DB WHERE clause).

import { z } from 'zod';
import { formatBounty, platformLabel } from './format';

// The constrainable dimensions of a filter-sub. Deliberately the four the plan fixed
// (platform / assetType / minReward / safeHarbor) — the AND of the /programs UI dimensions,
// no arbitrary boolean logic. `newOnly` lives on its own column, not here.
export interface FilterSubFilter {
  platform?: string[];
  assetType?: string[];
  minReward?: number;
  safeHarbor?: boolean;
}

// Sanity caps at the trust boundary. A filter_json is user input that becomes a SQL WHERE clause.
const MAX_MULTI = 20; // platforms / asset types in one sub
const MAX_TOKEN_LEN = 40; // a single platform / asset-type token
const MAX_MIN_REWARD = 100_000_000; // $100M ceiling (LayerZero-class); above this is a typo

const tokenList = z
  .array(z.string().trim().min(1).max(MAX_TOKEN_LEN))
  .max(MAX_MULTI)
  // dedupe, drop empties, keep it deterministic
  .transform((arr) => [...new Set(arr)])
  .optional();

const filterSchema = z
  .object({
    platform: tokenList,
    assetType: tokenList,
    minReward: z.number().int().positive().max(MAX_MIN_REWARD).optional(),
    safeHarbor: z.boolean().optional(),
  })
  .strict();

// Parse + clamp untrusted JSON into a FilterSubFilter. Returns null on anything malformed.
// Empty arrays and `safeHarbor: false` are normalized away so isEmptyFilter sees them as absent.
export function sanitizeFilterJson(input: unknown): FilterSubFilter | null {
  const parsed = filterSchema.safeParse(input);
  if (!parsed.success) return null;
  const f = parsed.data;
  const out: FilterSubFilter = {};
  if (f.platform?.length) out.platform = f.platform;
  if (f.assetType?.length) out.assetType = f.assetType;
  if (f.minReward) out.minReward = f.minReward;
  if (f.safeHarbor) out.safeHarbor = true;
  return out;
}

// A sub with no constraint AND no new_only would match every change on every run — a firehose.
// Reject it at create time. new_only alone is a valid sub ("ping me on any new program").
export function isEmptyFilter(f: FilterSubFilter): boolean {
  return !f.platform?.length && !f.assetType?.length && !f.minReward && !f.safeHarbor;
}

// Human-readable one-liner for the UI and the digest title. e.g.
// "HackerOne, Bugcrowd · min $5k · wildcard, api · safe harbor".
export function describeFilter(f: FilterSubFilter, newOnly = false): string {
  const parts: string[] = [];
  if (f.platform?.length) parts.push(f.platform.map(platformLabel).join(', '));
  if (f.minReward) parts.push(`min ${formatBounty(f.minReward, 'USD')}`);
  if (f.assetType?.length) parts.push(f.assetType.join(', '));
  if (f.safeHarbor) parts.push('safe harbor');
  if (newOnly) parts.push('new programs only');
  return parts.join(' · ') || 'any change';
}

// Serialize to the /programs query params (csv for arrays, safeHarbor=1) so a digest can deep-link
// to the exact matching view and the settings form can be prefilled from a /programs filter.
export function filterToParams(f: FilterSubFilter): URLSearchParams {
  const p = new URLSearchParams();
  if (f.platform?.length) p.set('platform', f.platform.join(','));
  if (f.assetType?.length) p.set('assetType', f.assetType.join(','));
  if (f.minReward) p.set('minReward', String(f.minReward));
  if (f.safeHarbor) p.set('safeHarbor', '1');
  return p;
}

// --- Self-check -------------------------------------------------------------

if (require.main === module) {
  const checks: Array<[string, boolean]> = [];
  const ok = (name: string, cond: boolean) => checks.push([name, cond]);

  // sanitize: valid full filter
  const a = sanitizeFilterJson({ platform: ['hackerone', 'hackerone'], minReward: 5000, safeHarbor: true });
  ok('dedupes platform', a?.platform?.length === 1);
  ok('keeps minReward', a?.minReward === 5000);
  ok('keeps safeHarbor', a?.safeHarbor === true);

  // sanitize: false/empty normalized away
  const b = sanitizeFilterJson({ platform: [], safeHarbor: false });
  ok('empty normalized to {}', b !== null && isEmptyFilter(b));

  // sanitize: rejects junk / unknown keys / overflow
  ok('rejects unknown key', sanitizeFilterJson({ evil: 1 }) === null);
  ok('rejects non-object', sanitizeFilterJson('nope') === null);
  ok('rejects negative reward', sanitizeFilterJson({ minReward: -1 }) === null);
  ok('rejects over-cap reward', sanitizeFilterJson({ minReward: MAX_MIN_REWARD + 1 }) === null);

  // isEmptyFilter
  ok('non-empty is not empty', !isEmptyFilter({ minReward: 1000 }));
  ok('empty object is empty', isEmptyFilter({}));

  // describe + params
  ok('describe non-empty', describeFilter({ platform: ['hackerone'], minReward: 5000 }).includes('HackerOne'));
  ok('describe new-only alone', describeFilter({}, true) === 'new programs only');
  ok('params csv', filterToParams({ platform: ['hackerone', 'bugcrowd'] }).get('platform') === 'hackerone,bugcrowd');

  let failed = 0;
  for (const [name, cond] of checks) {
    console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}`);
    if (!cond) failed++;
  }
  if (failed) process.exit(1);
  console.log(`all ${checks.length} discord-filter cases passed`);
}
