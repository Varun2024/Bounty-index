import Link from 'next/link';
import { stats, topPayouts } from '@/lib/db/queries';
import { formatBounty, relativeTime } from '@/lib/format';
import { HeroScopeCheck } from './hero-scope-check';
import { HeroSonar } from './hero-sonar';
import { FuzzSvg } from '@/app/_ui/fuzz-svg';

interface HeroProps {
  s: Awaited<ReturnType<typeof stats>> | null;
  top: Awaited<ReturnType<typeof topPayouts>>;
  mcpRequests: number;
  fuzzLines: string[];
}

// Mascot-forward hero: text on the left, the living Fuzz on the right reporting real findings from
// the index as he works. He replaces the old static hunt-scene illustration (that scene now lives on
// the 404 page). The dark-stage band is the atmosphere.
export function Hero({ s, top, mcpRequests, fuzzLines }: HeroProps) {
  const lastIngest = s?.lastIngestAt ? relativeTime(s.lastIngestAt) : null;
  const programCount = s?.programs.toLocaleString() ?? null;
  const platformCount = s?.platforms ?? 6;
  const topProgram = top[0] ?? null;

  return (
    <section className="relative overflow-hidden border-b border-neutral-900">
      <div className="relative z-10 max-w-[1440px] mx-auto px-6">
        <div className="grid lg:grid-cols-[1.35fr_0.65fr] gap-10 lg:gap-12 items-center lg:min-h-[88vh] py-14 lg:py-0">
        <div className="max-w-2xl animate-[fadeUp_.7s_ease-out_both]">
          {/* Trust line, above the headline on desktop; hidden on mobile so the headline sits
              directly on the scene's fading edge. */}
          <p className="hidden lg:flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-400">
            <span>
              <span className="mono tabular-nums text-neutral-200">2,000+</span> hunters / week
            </span>
            <span aria-hidden className="text-neutral-700">·</span>
            <span>free, no signup</span>
            {lastIngest && (
              <>
                <span aria-hidden className="text-neutral-700">·</span>
                <span>
                  refreshed <span className="text-neutral-200">{lastIngest}</span>
                </span>
              </>
            )}
          </p>

          <h1 className="mono lg:mt-6 lowercase text-[2.5rem] sm:text-[2.9rem] lg:text-[3.4rem] xl:text-[3.9rem] font-medium tracking-[-0.03em] leading-[0.98] text-neutral-50">
            every <span className="text-neutral-400">public bounty program,</span> one{' '}
            <span className="bg-gradient-to-br from-emerald-200 to-emerald-500 bg-clip-text text-transparent">index.</span>
          </h1>

          <p className="mt-7 text-lg md:text-xl text-neutral-300 leading-snug">
            {programCount ? (
              <>
                <span className="mono text-neutral-100 tabular-nums">{programCount}</span> programs across{' '}
                <span className="mono text-neutral-100 tabular-nums">{platformCount}</span> platforms. Fuzz checks any domain against all of them, live.
              </>
            ) : (
              <>Every public bug bounty program across eight platforms, in one index.</>
            )}
          </p>

          {/* The live action. */}
          <HeroScopeCheck programCount={programCount} />

          {/* Quiet secondary row: the agent surface, and one data hook into the leaderboard. */}
          <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
            <Link
              href="/mcp"
              className="group inline-flex items-center gap-2.5 rounded-lg border border-neutral-800 bg-neutral-900/40 py-2 pl-3 pr-3.5 transition hover:border-emerald-800/70 hover:bg-neutral-900/70 focus-ring"
            >
              <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
              <span className="text-neutral-300 group-hover:text-neutral-100 transition">MCP endpoint for agents</span>
              {mcpRequests > 0 && (
                <>
                  <span aria-hidden className="text-neutral-700">·</span>
                  <span className="mono tabular-nums text-emerald-300">{mcpRequests.toLocaleString()}</span>
                  <span className="text-neutral-400">served</span>
                </>
              )}
            </Link>
            {topProgram && (
              <Link
                href="/programs?sort=reward"
                className="group inline-flex items-center gap-2 text-neutral-400 hover:text-neutral-200 transition focus-ring rounded"
              >
                <span>biggest right now</span>
                <span className="mono tabular-nums text-emerald-300">
                  up to {formatBounty(topProgram.maxBounty, topProgram.currency ?? 'USD')}
                </span>
                <span aria-hidden className="text-emerald-400/70 transition group-hover:translate-x-0.5">→</span>
              </Link>
            )}
          </div>
        </div>

        {/* Right: the living Fuzz, reporting real findings as he works. Pet him. The sonar ping
            sits in his box so the rings stay centred on him; Fuzz is lifted above the rings. */}
        <div className="flex justify-center lg:justify-end animate-[fadeUp_.9s_ease-out_both]">
          <div className="relative">
            <HeroSonar />
            <div className="relative z-10">
              <FuzzSvg
                liveLines={fuzzLines}
                pettable
                sizeClass="w-[260px] h-[260px] sm:w-[320px] sm:h-[320px] lg:w-[380px] lg:h-[380px]"
              />
            </div>
          </div>
        </div>
        </div>
      </div>
    </section>
  );
}
