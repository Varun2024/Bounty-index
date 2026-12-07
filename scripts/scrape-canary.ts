// Scrape-health canary. Runs AFTER ingest. Catches the silent class the ingest 50% floor misses:
// a scraper (or upstream) that returns HTTP 200 + status 'ok' but far fewer scopes than yesterday,
// so coverage collapses without erroring. The canonical case: Immunefi once served empty assets:[]
// and zeroed in-scope scope for ~87% of programs with no error (see lib/ingest/immunefi.ts:155).
//
// How: compare per-platform live counts (programs, in-scope scopes) against a baseline stored in
// app_config. A single-run drop past the threshold on a meaningful platform is a CRITICAL alert
// (exit 1 so the CI step reds and, if OPS_WEBHOOK_URL is set, Discord pings). A source row marked
// 'error' or gone stale is a WARN. The ingest floor already blocks the worst writes for the repo
// platforms; this is the second line, scope-aware and covering the first-party scrapers too.
//
// Baseline is self-maintaining: healthy platforms ratchet to current each run; an alerting platform
// is FROZEN (keeps its old baseline) so a real cliff keeps alerting instead of poisoning the baseline
// down to the broken value. After a *legitimate* large shift, a human runs `--reset` to accept it.
//
// Run:  tsx scripts/scrape-canary.ts            (evaluate, write baseline, alert)
//       tsx scripts/scrape-canary.ts --dry       (evaluate + print, no baseline write, no exit 1)
//       tsx scripts/scrape-canary.ts --reset      (accept current as the new baseline, no alerts)
//       tsx scripts/scrape-canary.ts --selfcheck  (pure logic test, no DB)
// Env: DATABASE_URL (required); OPS_WEBHOOK_URL (optional Discord ops webhook).
import 'dotenv/config';
import { eq, sql } from 'drizzle-orm';
import { db, schema } from '@/lib/db/client';
import { postDiffToWebhook, type DiscordEmbed } from '@/lib/discord';

const BASELINE_KEY = 'scrape_canary_baseline';

// A platform must hold at least this many of a metric for a drop to count — below it, normal day-to-day
// wobble on a tiny source (e.g. retired standoff365) is noise, not a collapse.
const MIN_MEANINGFUL = 20;
const SCOPE_DROP = 0.4; // tighter than the ingest 50% floor: this is the scope-aware second line.
const PROGRAM_DROP = 0.4;
const STALE_HOURS = 36; // daily cron; >36h with no fresh run means a source silently stopped.

// Permanently dead sources keep a stale `sources` error row that would warn on every run and bury a
// real signal. federacy is gone from bounty-targets; standoff365 retired 2026-11-27 (SPA, unscrapable).
// See lib/ingest/bounty-targets.ts:13 and scripts/ingest.ts:485. Their old rows stay in the DB.
const RETIRED_SOURCES = new Set(['federacy', 'standoff365']);

interface PlatformCounts {
  programs: number;
  inScope: number;
}
type CountsMap = Record<string, PlatformCounts>;

interface SourceHealth {
  name: string;
  lastStatus: string | null;
  lastError: string | null;
  lastRunAt: Date | null;
}

type AlertKind = 'scope-zero' | 'scope-drop' | 'program-drop' | 'source-error' | 'stale';
interface Alert {
  platform: string;
  kind: AlertKind;
  detail: string;
}

interface Evaluation {
  critical: Alert[];
  warn: Alert[];
  nextBaseline: CountsMap;
}

// Pure decision core: baseline + current + source rows -> alerts + the baseline to store next.
// No I/O, no clock reads beyond the passed `now`, so it is fully testable (see --selfcheck).
export function evaluateCanary(
  baseline: CountsMap | null,
  current: CountsMap,
  sources: SourceHealth[],
  now: Date,
  opts: { scopeDrop: number; programDrop: number; minMeaningful: number; staleHours: number } = {
    scopeDrop: SCOPE_DROP,
    programDrop: PROGRAM_DROP,
    minMeaningful: MIN_MEANINGFUL,
    staleHours: STALE_HOURS,
  },
): Evaluation {
  const critical: Alert[] = [];
  const warn: Alert[] = [];
  const frozen = new Set<string>();

  for (const [platform, base] of Object.entries(baseline ?? {})) {
    const cur = current[platform] ?? { programs: 0, inScope: 0 };

    if (base.inScope >= opts.minMeaningful && cur.inScope === 0) {
      critical.push({ platform, kind: 'scope-zero', detail: `in-scope scopes ${base.inScope} -> 0` });
      frozen.add(platform);
      continue; // a hard zero is the strongest scope signal; don't also emit scope-drop.
    }
    if (base.inScope >= opts.minMeaningful && cur.inScope < base.inScope * (1 - opts.scopeDrop)) {
      const pct = Math.round((1 - cur.inScope / base.inScope) * 100);
      critical.push({ platform, kind: 'scope-drop', detail: `in-scope scopes ${base.inScope} -> ${cur.inScope} (-${pct}%)` });
      frozen.add(platform);
    }
    if (base.programs >= opts.minMeaningful && cur.programs < base.programs * (1 - opts.programDrop)) {
      const pct = Math.round((1 - cur.programs / base.programs) * 100);
      critical.push({ platform, kind: 'program-drop', detail: `programs ${base.programs} -> ${cur.programs} (-${pct}%)` });
      frozen.add(platform);
    }
  }

  for (const s of sources) {
    if (RETIRED_SOURCES.has(s.name)) continue; // dead source; its stale error row is not news.
    if (s.lastStatus === 'error') {
      warn.push({ platform: s.name, kind: 'source-error', detail: s.lastError ?? 'last run errored' });
    } else if (s.lastRunAt) {
      const ageH = (now.getTime() - s.lastRunAt.getTime()) / 3_600_000;
      if (ageH > opts.staleHours) {
        warn.push({ platform: s.name, kind: 'stale', detail: `no run in ${Math.round(ageH)}h` });
      }
    }
  }

  // Ratchet: track current for every healthy platform; freeze baseline for the ones that alerted so
  // the broken value never becomes the new normal. Platforms present in baseline but gone from current
  // (and too small to alert) keep their last-known baseline rather than being silently dropped.
  const nextBaseline: CountsMap = { ...(baseline ?? {}), ...current };
  for (const platform of frozen) {
    if (baseline?.[platform]) nextBaseline[platform] = baseline[platform];
  }
  return { critical, warn, nextBaseline };
}

async function currentCounts(): Promise<CountsMap> {
  const progRows = await db
    .select({ platform: schema.programs.platform, n: sql<number>`count(*)::int` })
    .from(schema.programs)
    .groupBy(schema.programs.platform);
  const scopeRows = await db
    .select({ platform: schema.programs.platform, n: sql<number>`count(*)::int` })
    .from(schema.scopes)
    .innerJoin(schema.programs, eq(schema.scopes.programId, schema.programs.id))
    .where(eq(schema.scopes.inScope, true))
    .groupBy(schema.programs.platform);

  const map: CountsMap = {};
  for (const r of progRows) map[r.platform] = { programs: r.n, inScope: 0 };
  for (const r of scopeRows) (map[r.platform] ??= { programs: 0, inScope: 0 }).inScope = r.n;
  return map;
}

async function readBaseline(): Promise<CountsMap | null> {
  const [row] = await db
    .select({ value: schema.appConfig.value })
    .from(schema.appConfig)
    .where(eq(schema.appConfig.key, BASELINE_KEY));
  if (!row) return null;
  const v = row.value as { platforms?: CountsMap } | null;
  return v?.platforms ?? null;
}

async function writeBaseline(platforms: CountsMap): Promise<void> {
  const value = { platforms, updatedAt: new Date().toISOString() };
  await db
    .insert(schema.appConfig)
    .values({ key: BASELINE_KEY, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: schema.appConfig.key, set: { value, updatedAt: new Date() } });
}

async function readSources(): Promise<SourceHealth[]> {
  return db
    .select({
      name: schema.sources.name,
      lastStatus: schema.sources.lastStatus,
      lastError: schema.sources.lastError,
      lastRunAt: schema.sources.lastRunAt,
    })
    .from(schema.sources);
}

function buildEmbed(critical: Alert[], warn: Alert[]): DiscordEmbed {
  const line = (a: Alert) => `• \`${a.platform}\` ${a.kind}: ${a.detail}`;
  const fields: DiscordEmbed['fields'] = [];
  if (critical.length) fields.push({ name: `Critical (${critical.length})`, value: critical.map(line).join('\n').slice(0, 1024) });
  if (warn.length) fields.push({ name: `Warnings (${warn.length})`, value: warn.map(line).join('\n').slice(0, 1024) });
  return {
    title: critical.length ? 'Scrape canary: coverage collapse' : 'Scrape canary: source warning',
    description: critical.length
      ? 'A platform lost programs or in-scope scope past the alert threshold in one run. Likely a silent scraper/upstream break.'
      : 'Ingest completed but one or more sources look unhealthy.',
    color: critical.length ? 0xef4444 : 0xf59e0b,
    timestamp: new Date().toISOString(),
    fields,
    footer: { text: 'bountyindex.in · scrape-canary' },
  };
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  const argv = process.argv.slice(2);
  const dry = argv.includes('--dry');
  const reset = argv.includes('--reset');

  const current = await currentCounts();

  if (reset) {
    await writeBaseline(current);
    console.log(JSON.stringify({ action: 'reset', baseline: current }, null, 2));
    return;
  }

  const baseline = await readBaseline();
  const sources = await readSources();
  const { critical, warn, nextBaseline } = evaluateCanary(baseline, current, sources, new Date());

  console.log(JSON.stringify({ firstRun: baseline === null, critical, warn, current }, null, 2));

  if ((critical.length || warn.length) && process.env.OPS_WEBHOOK_URL) {
    const res = await postDiffToWebhook(process.env.OPS_WEBHOOK_URL, buildEmbed(critical, warn));
    if (!res.ok) console.error(`[canary] ops webhook post failed: HTTP ${res.status}`);
  }

  // Freeze the baseline on a dry run; otherwise persist the ratcheted baseline so healthy growth
  // tracks and alerting platforms stay frozen until a human --reset accepts a real shift.
  if (!dry) await writeBaseline(nextBaseline);

  if (critical.length > 0) process.exitCode = 1;
}

// --- Self-check (no DB): tsx scripts/scrape-canary.ts --selfcheck ---
function selfCheck(): void {
  const now = new Date('2026-12-08T06:30:00Z');
  const baseline: CountsMap = {
    hackerone: { programs: 400, inScope: 9000 },
    immunefi: { programs: 180, inScope: 1500 },
    bugcrowd: { programs: 300, inScope: 4000 },
    standoff365: { programs: 8, inScope: 15 }, // tiny: below MIN_MEANINGFUL on both metrics
  };
  const current: CountsMap = {
    hackerone: { programs: 402, inScope: 9100 }, // healthy growth
    immunefi: { programs: 180, inScope: 200 }, // the 87% scope-collapse case
    bugcrowd: { programs: 300, inScope: 0 }, // hard zero
    standoff365: { programs: 8, inScope: 3 }, // shrank but tiny -> no alert
  };
  const sources: SourceHealth[] = [
    { name: 'hackerone', lastStatus: 'ok', lastError: null, lastRunAt: new Date('2026-12-08T06:05:00Z') },
    { name: 'hackenproof', lastStatus: 'error', lastError: 'HTTP 503', lastRunAt: new Date('2026-12-08T06:05:00Z') },
    { name: 'intigriti', lastStatus: 'ok', lastError: null, lastRunAt: new Date('2026-12-05T06:05:00Z') }, // stale
  ];

  const { critical, warn, nextBaseline } = evaluateCanary(baseline, current, sources, now);

  const has = (k: AlertKind, p: string) => critical.concat(warn).some((a) => a.kind === k && a.platform === p);
  const assert = (cond: boolean, msg: string) => {
    if (!cond) {
      console.error('FAIL', msg);
      process.exit(1);
    }
    console.log('ok  ', msg);
  };

  assert(has('scope-drop', 'immunefi'), 'immunefi 1500->200 scopes is a scope-drop');
  assert(has('scope-zero', 'bugcrowd'), 'bugcrowd ->0 scopes is a scope-zero');
  assert(!has('program-drop', 'standoff365') && !has('scope-drop', 'standoff365'), 'tiny standoff365 shrink is ignored');
  assert(!critical.some((a) => a.platform === 'hackerone'), 'healthy hackerone raises nothing');
  assert(critical.length === 2, `exactly two criticals (got ${critical.length})`);
  assert(has('source-error', 'hackenproof'), 'hackenproof error -> warn');
  assert(has('stale', 'intigriti'), 'intigriti 3-day-old run -> stale warn');
  // Ratchet: healthy platform tracks current; alerting platforms stay frozen at baseline.
  assert(nextBaseline.hackerone.inScope === 9100, 'healthy hackerone baseline ratchets up');
  assert(nextBaseline.immunefi.inScope === 1500, 'alerting immunefi baseline stays frozen');
  assert(nextBaseline.bugcrowd.inScope === 4000, 'alerting bugcrowd baseline stays frozen');

  console.log('all canary cases passed');
}

if (process.argv.includes('--selfcheck')) {
  selfCheck();
} else {
  main().catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  });
}
