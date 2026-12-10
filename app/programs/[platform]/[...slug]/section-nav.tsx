'use client';

import { useEffect, useMemo, useState } from 'react';
import { ExternalIcon } from '@/app/_ui/icons';
import { WatchStar } from '@/app/_ui/watch-button';

// Order mirrors the page: derived signals (changes, community) lead, then scope, then notes.
// Payouts is prepended when present (see below).
const BASE_SECTIONS = [
  { id: 'changes', label: 'Changes' },
  { id: 'community', label: 'Community' },
  { id: 'scope', label: 'Scope' },
  { id: 'notes', label: 'Notes' },
] as const;

interface SectionNavProps {
  hasPayouts?: boolean;
  programName: string;
  programUrl: string;
  programId: number;
  huntScore: number;
}

// Same tone ramp as the Hunt-score panel, so the sticky chip reads identically.
function scoreTone(score: number): string {
  if (score >= 75) return 'text-emerald-300';
  if (score >= 50) return 'text-emerald-400/80';
  if (score >= 25) return 'text-neutral-200';
  return 'text-neutral-400';
}

// Sticky sub-nav that highlights the section currently in view AND carries the program's identity,
// Hunt score and primary actions. It sticks just under the global header (h-14), so once the hero
// (with its own CTA) scrolls away, "open program" / watch / the score stay one tap off every scroll
// depth instead of forcing a scroll back to the top. The Payouts anchor only appears when the
// program has a Real-payouts card (N>=3), so the nav never links to a missing section.
export function SectionNav({ hasPayouts = false, programName, programUrl, programId, huntScore }: SectionNavProps) {
  const sections = useMemo(
    () => (hasPayouts ? [{ id: 'payouts', label: 'Payouts' }, ...BASE_SECTIONS] : [...BASE_SECTIONS]),
    [hasPayouts],
  );
  const [active, setActive] = useState<string>(sections[0].id);

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (els.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        // Of the sections crossing the band near the top, pick the highest one.
        const inBand = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (inBand[0]) setActive(inBand[0].target.id);
      },
      // Active = section whose top sits in the upper slice of the viewport, just below the
      // sticky header + this bar.
      { rootMargin: '-104px 0px -70% 0px', threshold: 0 },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav
      aria-label="On this page"
      className="sticky top-14 z-10 -mx-6 mb-2 border-b border-neutral-900 bg-background/90 backdrop-blur-md"
    >
      <div className="flex items-center gap-x-4 px-6 py-3 text-sm">
        {/* Identity — which program you're deep inside once the hero is gone. */}
        <span
          className="mono text-xs font-semibold text-neutral-200 truncate max-w-[34vw] md:max-w-[200px] shrink-0"
          title={programName}
        >
          {programName}
        </span>

        {/* Section anchors — scroll horizontally rather than overflow the row on narrow screens. */}
        <div className="flex items-center gap-x-4 min-w-0 flex-1 overflow-x-auto no-scrollbar">
          {sections.map((s) => {
            const isActive = active === s.id;
            return (
              <a
                key={s.id}
                href={`#${s.id}`}
                aria-current={isActive ? 'true' : undefined}
                className={`focus-ring rounded underline underline-offset-4 whitespace-nowrap transition ${
                  isActive
                    ? 'text-emerald-300 decoration-emerald-400'
                    : 'text-neutral-400 decoration-neutral-800 hover:text-emerald-300 hover:decoration-emerald-400'
                }`}
              >
                {s.label}
              </a>
            );
          })}
        </div>

        {/* Verdict + primary actions, pinned right, always on screen. */}
        <div className="ml-auto flex items-center gap-2 shrink-0">
          <span
            className="mono text-xs tabular-nums hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-neutral-800 bg-neutral-950/60"
            title="Hunt score — how we rank the index"
          >
            <span className="text-neutral-400 text-[10px] uppercase tracking-widest">hunt</span>
            <span className={scoreTone(huntScore)}>{huntScore}</span>
          </span>
          <WatchStar programId={programId} />
          <a
            href={programUrl}
            target="_blank"
            rel="noreferrer"
            className="focus-ring cta-arrow mono text-xs px-3 py-1.5 bg-emerald-400 text-neutral-950 rounded-md hover:bg-emerald-300 transition inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            open <ExternalIcon size={11} className="arrow" />
          </a>
        </div>
      </div>
    </nav>
  );
}
