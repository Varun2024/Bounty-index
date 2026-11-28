'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// Fuzz, the living mascot, as one rigged SVG. Every part moves on its own (chest breathes, eyes
// blink, ears sway, tail wags), so he is genuinely animated, not a slideshow of stills. He can hold
// a mood (idle / sniff / found / sleep) and keep moving at the same time. Optionally he drifts
// between moods on his own, reports live findings in a bubble, and can be petted (pointer or
// keyboard), which makes him happy. Reduced-motion safe: the loops stop, the poses still read.

export type FuzzMood = 'idle' | 'sniff' | 'found' | 'sleep';

interface FuzzSvgProps {
  /** Hold a fixed mood (for state surfaces like loading/empty). Omit to let him drift. */
  mood?: FuzzMood;
  /** Drift idle → sniff → found on his own. Default true when no fixed `mood` is set. */
  autoplay?: boolean;
  /** Let the viewer pet him (pointer hover/press, or keyboard). */
  pettable?: boolean;
  /** When set, he reports one of these in a bubble each time he finds something. */
  liveLines?: string[];
  /** Tailwind size classes for the SVG box. */
  sizeClass?: string;
  /** Extra classes on the root wrapper (alignment, margins). */
  className?: string;
  /** Accessible description of what he's doing. */
  label?: string;
}

const DRIFT: Array<[FuzzMood, number]> = [
  ['idle', 3400],
  ['sniff', 2000],
  ['found', 3200],
];

export function FuzzSvg({
  mood,
  autoplay,
  pettable = false,
  liveLines,
  sizeClass = 'w-[240px] h-[240px]',
  className = '',
  label = 'Fuzz, the scope hound',
}: FuzzSvgProps) {
  const drifts = mood == null && (autoplay ?? true);
  const hasBubble = Array.isArray(liveLines) && liveLines.length > 0;

  const [current, setCurrent] = useState<FuzzMood>(mood ?? 'idle');
  const [line, setLine] = useState<string | null>(null);
  const [pets, setPets] = useState(0);
  const timer = useRef<number | null>(null);
  const stepIdx = useRef(0);
  const lineIdx = useRef(0);
  const petting = useRef(false);

  const report = useCallback(() => {
    if (!hasBubble) return;
    setLine(liveLines![lineIdx.current % liveLines!.length]);
    lineIdx.current += 1;
  }, [hasBubble, liveLines]);

  // Self-drift between moods (only when not holding a fixed mood and not being petted).
  useEffect(() => {
    if (!drifts) {
      setCurrent(mood ?? 'idle');
      return;
    }
    let alive = true;
    const tick = () => {
      if (!alive || petting.current) return;
      const [m, ms] = DRIFT[stepIdx.current % DRIFT.length];
      stepIdx.current += 1;
      setCurrent(m);
      if (m === 'found') report();
      else setLine(null);
      timer.current = window.setTimeout(tick, ms);
    };
    timer.current = window.setTimeout(tick, 1200);
    return () => {
      alive = false;
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [drifts, mood, report]);

  const pet = useCallback(() => {
    if (!pettable) return;
    petting.current = true;
    if (timer.current) window.clearTimeout(timer.current);
    setCurrent('found');
    setPets((p) => p + 1);
    report();
  }, [pettable, report]);

  const unpet = useCallback(() => {
    if (!pettable) return;
    petting.current = false;
    if (drifts) {
      // resume drifting from a rest
      setCurrent('idle');
      setLine(null);
      stepIdx.current = 0;
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(function resume() {
        if (petting.current) return;
        const [m, ms] = DRIFT[stepIdx.current % DRIFT.length];
        stepIdx.current += 1;
        setCurrent(m);
        if (m === 'found') report(); else setLine(null);
        timer.current = window.setTimeout(resume, ms);
      }, 1400);
    } else {
      setCurrent(mood ?? 'idle');
    }
  }, [pettable, drifts, mood, report]);

  const interactive = pettable;
  const Wrapper = interactive ? 'button' : 'div';

  return (
    <div className={`relative inline-block ${className}`}>
      <style>{css}</style>

      {hasBubble && (
        <div
          aria-live="polite"
          className={`pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 lg:left-0 lg:translate-x-0 z-10 w-[min(17rem,88%)] rounded-xl rounded-bl-sm border border-neutral-800 bg-background px-3.5 py-2.5 shadow-[0_18px_50px_-18px_rgba(0,0,0,0.85)] transition-all duration-300 ease-out motion-reduce:transition-opacity ${
            line ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 motion-reduce:translate-y-0'
          }`}
        >
          <p className="mono text-[11px] uppercase tracking-widest text-emerald-400/90">Fuzz found</p>
          <p className="mt-1 text-sm text-neutral-200 leading-snug">{line ?? ' '}</p>
        </div>
      )}

      <Wrapper
        {...(interactive
          ? {
              type: 'button' as const,
              'aria-label': `Pet ${label}`,
              onPointerEnter: pet,
              onPointerDown: pet,
              onPointerLeave: unpet,
              onFocus: pet,
              onBlur: unpet,
              onClick: pet,
            }
          : { 'aria-hidden': false, role: 'img', 'aria-label': label })}
        className={`fz relative block bg-transparent border-0 p-0 ${interactive ? 'cursor-pointer focus-ring rounded-full' : ''}`}
        data-mood={current}
      >
        {/* Petting hearts: one floats up per pet. Keyed so each restarts the animation. */}
        {pets > 0 && (
          <span key={pets} aria-hidden className="fz-heart" style={{ left: '50%' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="#34d399">
              <path d="M12 21s-7.5-4.6-10-9.1C.4 8.8 2 5.5 5.2 5.5c2 0 3.2 1.1 3.8 2.1.6-1 1.8-2.1 3.8-2.1 3.2 0 4.8 3.3 3.2 6.4C19.5 16.4 12 21 12 21z" />
            </svg>
          </span>
        )}

        <svg viewBox="0 0 320 340" className={`${sizeClass} select-none object-contain`} aria-hidden>
          <ellipse cx="160" cy="318" rx="98" ry="15" fill="rgba(0,0,0,.38)" />
          <g className="breathe">
            <g className="tail">
              <path d="M230 266 q34 -4 44 -36 q6 -18 -8 -24 q-11 -4 -17 9 q-9 22 -31 33 z" fill="#7c5230" />
            </g>
            <g className="body">
              <path d="M60 244 q-8 68 46 72 q54 4 108 0 q54 -4 46 -72 q-10 -72 -100 -72 q-90 0 -100 72 z" fill="#c89a61" />
              <ellipse cx="160" cy="250" rx="50" ry="56" fill="#e6c893" />
              <rect x="125" y="250" width="27" height="62" rx="13.5" fill="#e6c893" />
              <rect x="168" y="250" width="27" height="62" rx="13.5" fill="#e6c893" />
              <ellipse cx="138.5" cy="310" rx="18" ry="11" fill="#e6c893" />
              <ellipse cx="181.5" cy="310" rx="18" ry="11" fill="#e6c893" />
            </g>
            <g className="head">
              <g className="ear earL">
                <path d="M104 90 q-42 8 -48 62 q-4 42 20 56 q19 11 31 -6 q10 -16 4 -50 q-6 -40 -7 -62 z" fill="#7c5230" />
              </g>
              <g className="ear earR">
                <path d="M216 90 q42 8 48 62 q4 42 -20 56 q-19 11 -31 -6 q-10 -16 -4 -50 q6 -40 7 -62 z" fill="#7c5230" />
              </g>
              <ellipse cx="126" cy="150" rx="30" ry="35" fill="#c89a61" />
              <ellipse cx="194" cy="150" rx="30" ry="35" fill="#c89a61" />
              <ellipse cx="160" cy="116" rx="76" ry="70" fill="#c89a61" />
              <path d="M132 82 q28 -11 56 0" stroke="#7c5230" strokeWidth="3" fill="none" opacity=".45" />
              <path d="M126 95 q34 -12 68 0" stroke="#7c5230" strokeWidth="3" fill="none" opacity=".35" />
              <ellipse cx="160" cy="158" rx="41" ry="35" fill="#e6c893" />
              <g className="brows">
                <ellipse cx="136" cy="110" rx="14" ry="7" fill="#7c5230" opacity=".5" />
                <ellipse cx="184" cy="110" rx="14" ry="7" fill="#7c5230" opacity=".5" />
              </g>
              <g className="eyes">
                <g>
                  <ellipse cx="136" cy="126" rx="11" ry="13" fill="#221b17" />
                  <circle cx="139.5" cy="121" r="3" fill="#fff" opacity=".85" />
                </g>
                <g>
                  <ellipse cx="184" cy="126" rx="11" ry="13" fill="#221b17" />
                  <circle cx="187.5" cy="121" r="3" fill="#fff" opacity=".85" />
                </g>
              </g>
              <path d="M124 141 q11 8 22 4" stroke="#7c5230" strokeWidth="2.5" fill="none" opacity=".4" />
              <path d="M174 141 q11 8 22 4" stroke="#7c5230" strokeWidth="2.5" fill="none" opacity=".4" />
              <g className="tongue">
                <path d="M150 178 q10 20 20 0 z" fill="#e2768c" />
              </g>
              <path d="M140 178 q20 13 40 0" stroke="#221b17" strokeWidth="3" fill="none" strokeLinecap="round" />
              <ellipse cx="160" cy="162" rx="15" ry="12" fill="#221b17" />
              <ellipse cx="155" cy="160" rx="3" ry="4" fill="#000" opacity=".55" />
              <ellipse cx="165" cy="160" rx="3" ry="4" fill="#000" opacity=".55" />
              <ellipse cx="156" cy="157" rx="4" ry="3" fill="#fff" opacity=".25" />
              {/* closed-eye line, shown only when sleeping */}
              <path className="shut" d="M126 127 q10 6 20 0 M174 127 q10 6 20 0" stroke="#221b17" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0" />
              <path d="M120 186 q40 22 80 0" stroke="#20160f" strokeWidth="10" fill="none" strokeLinecap="round" />
              <circle cx="160" cy="198" r="7" fill="#10a56f" />
            </g>
          </g>
        </svg>
      </Wrapper>
    </div>
  );
}

const css = `
  .fz .breathe, .fz .tail, .fz .head, .fz .ear, .fz .eyes, .fz .brows, .fz .tongue { transform-box: fill-box; }
  .fz .breathe { transform-origin: 50% 100%; animation: fz-breathe 4.2s ease-in-out infinite; }
  .fz .tail { transform-origin: 18% 92%; animation: fz-wag 1.15s ease-in-out infinite; }
  .fz .earL { transform-origin: 54% 8%; animation: fz-swayL 3.4s ease-in-out infinite; }
  .fz .earR { transform-origin: 46% 8%; animation: fz-swayR 3.8s ease-in-out infinite; }
  .fz .eyes { transform-origin: 50% 46%; animation: fz-blink 5s ease-in-out infinite; transition: transform .3s ease; }
  .fz .head { transform-origin: 50% 90%; transition: transform .45s cubic-bezier(.22,1,.36,1); }
  .fz .brows { transform-origin: 50% 50%; transition: transform .35s ease; }
  .fz .tongue { transform-origin: 50% 0%; transform: scaleY(0); opacity: 0; transition: transform .3s ease, opacity .3s ease; }
  .fz .shut { transition: opacity .3s ease; }

  @keyframes fz-breathe { 0%,100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-3px) scale(1.013); } }
  @keyframes fz-wag { 0%,100% { transform: rotate(-11deg); } 50% { transform: rotate(15deg); } }
  @keyframes fz-swayL { 0%,100% { transform: rotate(-3deg); } 50% { transform: rotate(4.5deg); } }
  @keyframes fz-swayR { 0%,100% { transform: rotate(3deg); } 50% { transform: rotate(-4.5deg); } }
  @keyframes fz-blink { 0%,90%,100% { transform: scaleY(1); } 94% { transform: scaleY(.08); } 97% { transform: scaleY(1); } }

  .fz[data-mood="sniff"] .head { transform: rotate(6deg) translateY(5px); }
  .fz[data-mood="sniff"] .tail { animation-duration: 1.6s; }
  .fz[data-mood="found"] .head { transform: rotate(-3deg) translateY(-3px); }
  .fz[data-mood="found"] .brows { transform: translateY(-4px); }
  .fz[data-mood="found"] .tongue { transform: scaleY(1); opacity: 1; }
  .fz[data-mood="found"] .tail { animation-duration: .42s; }
  .fz[data-mood="sleep"] .tail { animation: none; }
  .fz[data-mood="sleep"] .eyes { transform: scaleY(.05); }
  .fz[data-mood="sleep"] .shut { opacity: 1; }
  .fz[data-mood="sleep"] .breathe { animation-duration: 6s; }

  .fz-heart { position: absolute; top: 8%; z-index: 5; transform: translateX(-50%); pointer-events: none; animation: fz-float .95s ease-out forwards; }
  @keyframes fz-float { 0% { opacity: 0; transform: translate(-50%, 6px) scale(.6); } 25% { opacity: 1; } 100% { opacity: 0; transform: translate(-50%, -34px) scale(1); } }

  @media (prefers-reduced-motion: reduce) {
    .fz .breathe, .fz .tail, .fz .earL, .fz .earR, .fz .eyes { animation: none !important; }
    .fz .head, .fz .brows, .fz .tongue, .fz .shut, .fz-heart { transition: none !important; animation: none !important; }
  }
`;
