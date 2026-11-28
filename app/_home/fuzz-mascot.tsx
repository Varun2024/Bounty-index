'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { FUZZ_LINES } from '@/lib/fuzz-lines';

// The living Fuzz: a layout-agnostic mascot that animates on its own (breathe → sniff → find →
// rest, with an occasional doze) and reports real findings from the index when they're passed in,
// falling back to hunter tips otherwise. No interaction. Reduced-motion safe (breathe stops; he
// still cycles lines calmly). Drop it into any container; it fills the width and centers.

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

interface FuzzMascotProps {
  liveLines?: string[];
  /** Tailwind size classes for the image, so the hero and other spots can scale it. */
  sizeClass?: string;
}

export function FuzzMascot({ liveLines = [], sizeClass = 'w-[240px] h-[240px] md:w-[300px] md:h-[300px]' }: FuzzMascotProps) {
  const hasLive = liveLines.length > 0;
  const lines = hasLive ? liveLines : FUZZ_LINES;

  const [expr, setExpr] = useState<Expression>('idle');
  const [line, setLine] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const lineIdx = useRef(0);
  const reportCount = useRef(0);

  useEffect(() => {
    const linesRef = lines;
    let alive = true;
    const next = (fn: () => void, ms: number) => {
      if (!alive) return;
      timer.current = window.setTimeout(fn, ms);
    };
    const rest = () => {
      setExpr('idle');
      setLine(null);
      if (reportCount.current > 0 && reportCount.current % DOZE_EVERY === 0) next(doze, REST_MS);
      else next(sniff, REST_MS);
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
    next(sniff, 1200);
    return () => {
      alive = false;
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [lines]);

  return (
    <div className="relative w-full flex justify-center lg:justify-end">
      <style>{`
        @keyframes fuzz-breathe {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-5px) scale(1.015); }
        }
        .fuzz-anim { animation: fuzz-breathe 5s ease-in-out infinite; transform-origin: bottom center; }
        @media (prefers-reduced-motion: reduce) { .fuzz-anim { animation: none; } }
      `}</style>

      {/* Quip bubble: floats above-left of Fuzz, fades in on each find. */}
      <div
        aria-live="polite"
        className={`pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 lg:left-0 lg:translate-x-0 z-10 w-[min(17rem,88%)] rounded-xl rounded-bl-sm border border-neutral-800 bg-background px-3.5 py-2.5 shadow-[0_18px_50px_-18px_rgba(0,0,0,0.85)] transition-all duration-300 ease-out motion-reduce:transition-opacity ${
          line ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 motion-reduce:translate-y-0'
        }`}
      >
        <p className="mono text-[11px] uppercase tracking-widest text-emerald-400/90">{hasLive ? 'Fuzz found' : 'Fuzz says'}</p>
        <p className="mt-1 text-sm text-neutral-200 leading-snug">{line ?? ' '}</p>
      </div>

      <div className="fuzz-anim">
        <Image
          src={SRC[expr]}
          alt={ALT[expr]}
          width={320}
          height={320}
          priority
          className={`${sizeClass} select-none object-contain`}
          draggable={false}
        />
      </div>
    </div>
  );
}
