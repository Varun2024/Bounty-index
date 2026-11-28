// Fuzz's hunter-flavored one-liners. Shared by the passive corner whisper (FuzzWhisper) and the
// interactive home mascot (FuzzPlay). Kept genuine and specific: no buzzwords, no em dashes.
export const FUZZ_LINES = [
  'Recon pays. Map the scope before you poke it.',
  'The boring programs have the lonely bugs.',
  'Read the policy twice. Dupes hide in the fine print.',
  'Low-hanging fruit is gone. Go one subdomain deeper.',
  'A small bug reported well beats a big one reported badly.',
  'Scope moved today. Someone is already looking. Be first.',
  'Chain the mediums. Impact adds up.',
  'New program, smaller crowd. Worth a look.',
  'Tired eyes miss bugs. Save a filter, come back sharp.',
  'The best bug is the one nobody filtered for.',
  'Out of scope is a trap, not a dare. Respect it.',
  'Came up empty? That is recon, not failure. Next target.',
];

// Pick a random line that isn't the one at `avoidIndex`. Returns [index, line].
export function pickFuzzLine(avoidIndex: number): [number, string] {
  let i = Math.floor(Math.random() * FUZZ_LINES.length);
  if (FUZZ_LINES.length > 1 && i === avoidIndex) i = (i + 1) % FUZZ_LINES.length;
  return [i, FUZZ_LINES[i]];
}

// --- Live findings ----------------------------------------------------------
// Turn the data the home page already fetches into real things Fuzz can "report". No new queries:
// callers pass what they already have. Lines are plain sentences (no em dashes); the mascot speaks
// them on a timer. Returns [] when there's nothing live, so the caller falls back to FUZZ_LINES.

import { formatBounty, platformLabel } from './format';

interface FuzzProgram {
  name: string;
  platform: string;
  maxBounty: number | null;
  currency: string | null;
}
interface FuzzStats {
  programs: number;
  bountyPrograms: number;
  inScopeAssets: number;
  platforms: number;
}
interface FuzzChange {
  program: { name: string };
  diff: {
    added: string[];
    rewardDelta: { from: number | null; to: number | null } | null;
    bountyTransition: { from: boolean; to: boolean } | null;
    statusChange: { from: string | null; to: string | null } | null;
  };
}

interface FuzzData {
  stats: FuzzStats | null;
  top: FuzzProgram[];
  trending: FuzzProgram[];
  changes: FuzzChange[];
}

export function buildFuzzLines(data: FuzzData): string[] {
  const lines: string[] = [];
  const { stats, top, trending, changes } = data;

  // Highest-signal first: recent scope/reward/status movements.
  for (const c of changes.slice(0, 3)) {
    const name = c.program.name;
    if (c.diff.bountyTransition?.to === true && c.diff.bountyTransition.from === false) {
      lines.push(`${name} just started paying cash. Fresh crowd.`);
    } else if (c.diff.added.length > 0) {
      const n = c.diff.added.length;
      lines.push(`Scope grew on ${name}: ${n} new ${n === 1 ? 'asset' : 'assets'} in range.`);
    } else if (c.diff.rewardDelta && c.diff.rewardDelta.to != null && c.diff.rewardDelta.from != null && c.diff.rewardDelta.to > c.diff.rewardDelta.from) {
      lines.push(`Reward went up on ${name}. Someone is paying more.`);
    } else if (c.diff.statusChange?.to === 'open') {
      lines.push(`${name} reopened to hunters.`);
    }
  }

  // A standout new program from the last month.
  const t = trending[0];
  if (t && t.maxBounty) {
    lines.push(`New this month: ${t.name} on ${platformLabel(t.platform)}, up to ${formatBounty(t.maxBounty, t.currency ?? 'USD')}.`);
  }

  // The biggest payout currently in the index.
  const topPay = top.find((p) => p.maxBounty);
  if (topPay && topPay.maxBounty) {
    lines.push(`Biggest ceiling right now: ${topPay.name}, up to ${formatBounty(topPay.maxBounty, topPay.currency ?? 'USD')}.`);
  }

  // The index at a glance.
  if (stats && stats.programs > 0) {
    lines.push(`Tracking ${stats.programs.toLocaleString()} programs across ${stats.platforms} platforms. ${stats.bountyPrograms.toLocaleString()} pay cash.`);
    if (stats.inScopeAssets > 0) {
      lines.push(`${stats.inScopeAssets.toLocaleString()} in-scope assets mapped and watched daily.`);
    }
  }

  return lines;
}

// ponytail self-check: real data in → real sentences out, empty in → [].
if (typeof require !== 'undefined' && require.main === module) {
  const out = buildFuzzLines({
    stats: { programs: 3500, bountyPrograms: 1800, inScopeAssets: 90000, platforms: 7 },
    top: [{ name: 'PlayStation', platform: 'hackerone', maxBounty: 50000, currency: 'USD' }],
    trending: [{ name: 'Acme', platform: 'bugcrowd', maxBounty: 10000, currency: 'USD' }],
    changes: [{ program: { name: 'Shopify' }, diff: { added: ['*.shop.dev'], rewardDelta: null, bountyTransition: null, statusChange: null } }],
  });
  if (out.length < 4) throw new Error(`expected rich lines, got ${out.length}`);
  if (buildFuzzLines({ stats: null, top: [], trending: [], changes: [] }).length !== 0) throw new Error('empty data should yield []');
  console.log('buildFuzzLines OK:\n' + out.map((l) => '  - ' + l).join('\n'));
}
