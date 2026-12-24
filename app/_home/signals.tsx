import { FuzzSvg } from '@/app/_ui/fuzz-svg';
import type { getRecentChanges, trendingNewPayouts, PayoutDistribution } from '@/lib/db/queries';
import { PulsePanel, ChangeRow, TrendingRow } from './pulse';
import { PayoutPanel, CoveragePanel } from './data-illustration';

interface SignalsProps {
  changes: Awaited<ReturnType<typeof getRecentChanges>>;
  trending: Awaited<ReturnType<typeof trendingNewPayouts>>;
  dist: PayoutDistribution | null;
  platforms: { platform: string; programs: number }[];
}

// One unified "what's happening + what it adds up to" section. Previously two back-to-back 2-panel
// sections (Pulse's live feeds, then the corpus charts) — the same content, but stacked, read as a
// wall of identical grids and cost a whole extra section envelope. Merged into a single 2x2 grid
// under one header: live feeds on top, the corpus charts beneath. No content removed.
export function Signals({ changes, trending, dist, platforms }: SignalsProps) {
  const hasPulse = changes.length > 0 || trending.length > 0;
  const hasPayouts = dist != null && dist.n >= 8; // same aggregate floor the program card uses
  const hasCoverage = platforms.length > 0;
  if (!hasPulse && !hasPayouts && !hasCoverage) return null;

  return (
    <section className="max-w-[1440px] mx-auto px-6 py-20 md:py-28">
      {/* Mirror of the Comparison intro: illustration sits on the LEFT here so neighbouring
          sections don't share one layout. */}
      <div className="mb-12 grid gap-10 lg:grid-cols-2 lg:gap-16 lg:items-center">
        <div className="reveal reveal-delay-1 lg:order-last">
          <p className="text-sm text-neutral-400 mb-3">Live, and in the data</p>
          <h2 className="mono text-4xl md:text-5xl font-medium text-neutral-50 tracking-[-0.02em]">
            What&apos;s moving,<br />
            <span className="text-neutral-400">and what it adds up to.</span>
          </h2>
          <p className="mt-5 text-lg text-neutral-300 leading-snug">
            Fuzz watches every program in the index. Scope and reward changes surface here the day they
            happen, and the corpus charts show what it all adds up to.
          </p>
        </div>

        {/* Fuzz on watch: monitoring the index as rows move. */}
        <div className="reveal relative aspect-[4/3] overflow-hidden rounded-2xl border border-neutral-900 bg-neutral-950 lg:order-first">
          <div aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(55% 52% at 50% 44%, rgba(16,165,111,0.12), transparent 70%)' }} />
          {/* Live sensing: scent rings pulse outward from Fuzz, like sonar over the index. */}
          <div aria-hidden className="absolute inset-0 flex items-center justify-center">
            <style>{`
              .sig-ring{position:absolute;width:52%;aspect-ratio:1;border:1px solid rgba(16,165,111,.5);border-radius:50%;opacity:0;animation:sig-ping 3.3s ease-out infinite}
              .sig-ring:nth-child(2){animation-delay:1.1s}
              .sig-ring:nth-child(3){animation-delay:2.2s}
              @keyframes sig-ping{0%{transform:scale(.35);opacity:0}12%{opacity:.5}100%{transform:scale(1.55);opacity:0}}
              @media (prefers-reduced-motion:reduce){.sig-ring{animation:none;opacity:.14;transform:scale(1.1)}}
            `}</style>
            <span className="sig-ring" />
            <span className="sig-ring" />
            <span className="sig-ring" />
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <FuzzSvg mood="sniff" pettable sizeClass="w-[190px] h-[190px] md:w-[250px] md:h-[250px]" label="Fuzz, watching the index for changes" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8 items-start">
        {hasPulse && (
          <>
            <PulsePanel
              eyebrow="Scope moved"
              hint="last 7 days"
              empty="No scope or reward changes in the last 7 days."
              footer={changes.length > 0 ? { href: '/whats-new', label: 'all changes' } : undefined}
            >
              {changes.map((c) => (
                <ChangeRow key={`${c.program.id}-${c.capturedAt.getTime()}`} c={c} />
              ))}
            </PulsePanel>

            <PulsePanel
              eyebrow="Top new payouts"
              hint="last 30 days"
              empty="No paying programs added recently."
              footer={trending.length > 0 ? { href: '/programs?sort=reward', label: 'full leaderboard' } : undefined}
            >
              {trending.map((p) => (
                <TrendingRow key={p.id} p={p} />
              ))}
            </PulsePanel>
          </>
        )}

        {hasPayouts && <PayoutPanel dist={dist!} />}
        {hasCoverage && <CoveragePanel platforms={platforms} />}
      </div>
    </section>
  );
}
