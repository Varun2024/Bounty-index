'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { SectionEyebrow } from './shared';
import { FUZZ_LINES } from '@/lib/fuzz-lines';

// Fuzz, alive. He animates on his own (a slow breathe, a sniff, then he "finds" something and
// reports it) and speaks real findings pulled from the live index when they're passed in, falling
// back to hunter tips when there's nothing fresh. No interaction: he just works, like the crawler
// he stands for. Reduced-motion safe (the breathe stops; he still cycles lines calmly).

type Expression = 'idle' | 'hunt' | 'found' | 'sleep';

const SRC: Record<Expression, string> = {
  idle: '/fuzz.png',
  hunt: '/fuzz-hunt.png',
  found: '/fuzz-found.png',
  sleep: '/fuzz-sleep.png',
};

const ALT: Record<Expression, string> = {
  idle: 'Fuzz the bloodhound, sitting calmly',
  hunt: 'Fuzz, ears perked, on the scent',
  found: 'Fuzz, delighted, having found something',
  sleep: 'Fuzz, dozing',
};

// Cycle timings (ms). rest → sniff → report → rest, with an occasional doze.
const REST_MS = 3400;
const SNIFF_MS = 1100;
const REPORT_MS = 4200;
const DOZE_MS = 2600;
const DOZE_EVERY = 4; // doze once every N reports

interface FuzzPlayProps {
  liveLines?: string[];
}

export function FuzzPlay({ liveLines = [] }: FuzzPlayProps) {
  const hasLive = liveLines.length > 0;
  const lines = hasLive ? liveLines : FUZZ_LINES;

  const [expr, setExpr] = useState<Expression>('idle');
  const [line, setLine] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const lineIdx = useRef(0);
  const reportCount = useRef(0);

  useEffect(() => {
    // A self-advancing state machine. One timer at a time; cleared on unmount.
    const linesRef = lines; // captured; re-runs if the lines array identity changes
    let alive = true;

    const next = (fn: () => void, ms: number) => {
      if (!alive) return;
      timer.current = window.setTimeout(fn, ms);
    };

    const rest = () => {
      setExpr('idle');
      setLine(null);
      // Every few reports, take a nap before the next sniff.
      if (reportCount.current > 0 && reportCount.current % DOZE_EVERY === 0) {
        next(doze, REST_MS);
      } else {
        next(sniff, REST_MS);
      }
    };

    const doze = () => {
      setExpr('sleep');
      next(sniff, DOZE_MS);
    };

    const sniff = () => {
      setExpr('hunt');
      next(report, SNIFF_MS);
    };

    const report = () => {
      setExpr('found');
      setLine(linesRef[lineIdx.current % linesRef.length]);
      lineIdx.current += 1;
      reportCount.current += 1;
      next(rest, REPORT_MS);
    };

    // Start gently: a first sniff shortly after mount.
    next(sniff, 1200);

    return () => {
      alive = false;
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [lines]);

  return (
    <section className="border-t border-neutral-900">
      {/* Ambient breathe/sniff motion. Stops entirely under reduced-motion. */}
      <style>{`
        @keyframes fuzz-breathe {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-5px) scale(1.015); }
        }
        .fuzz-anim { animation: fuzz-breathe 5s ease-in-out infinite; transform-origin: bottom center; }
        @media (prefers-reduced-motion: reduce) { .fuzz-anim { animation: none; } }
      `}</style>
      <div className="max-w-[1200px] mx-auto px-6 py-20 md:py-24">
        <div className="grid gap-10 md:gap-16 md:grid-cols-2 md:items-center">
          {/* Left: who he is */}
          <div className="max-w-xl">
            <SectionEyebrow n="06" label="Fuzz" />
            <h2 className="mt-3 text-3xl md:text-4xl font-semibold tracking-tight text-neutral-50">
              Meet Fuzz, the nose behind the index.
            </h2>
            <p className="mt-4 text-lg text-neutral-300 leading-snug">
              Every morning he works the platforms for scope that moved, rewards that changed, and new
              programs worth a look. The rest of this site is his nose, written down.
            </p>
            <p className="mt-4 mono text-[11px] uppercase tracking-widest text-emerald-400/90">
              {hasLive ? 'live from the daily crawl' : 'field notes from the index'}
            </p>
          </div>

          {/* Right: the mascot, reporting */}
          <div className="relative flex justify-center md:justify-end">
            {/* Quip bubble */}
            <div
              aria-live="polite"
              className={`pointer-events-none absolute -top-2 left-1/2 md:left-auto md:right-8 z-10 w-[min(18rem,80%)] -translate-x-1/2 md:translate-x-0 rounded-xl rounded-bl-sm border border-neutral-800 bg-background px-3.5 py-2.5 shadow-[0_18px_50px_-18px_rgba(0,0,0,0.85)] transition-all duration-300 ease-out motion-reduce:transition-opacity ${
                line ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 motion-reduce:translate-y-0'
              }`}
            >
              <p className="mono text-[11px] uppercase tracking-widest text-emerald-400/90">Fuzz found</p>
              <p className="mt-1 text-sm text-neutral-200 leading-snug">{line ?? ' '}</p>
            </div>

            <div className="fuzz-anim">
              <Image
                src={SRC[expr]}
                alt={ALT[expr]}
                width={300}
                height={300}
                priority={false}
                className="w-[220px] h-[220px] md:w-[300px] md:h-[300px] select-none object-contain"
                draggable={false}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
