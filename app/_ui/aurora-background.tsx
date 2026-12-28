'use client';

// Aurora background, adapted from Aceternity UI (https://ui.aceternity.com/components/aurora-background).
// Kept: the moving repeating-linear-gradient "aurora" (the `aurora` keyframe + blur + radial mask).
// Changed: recoloured to the brand emerald ramp, and driven by colour directly instead of Aceternity's
// per-theme `invert` trick (that flips the hue between themes, which only reads right for their blue),
// so the aurora stays emerald on both the dark and the light hero. Opacity steps up in dark via the
// .dark class variant. Pure CSS, no dependency; the drift stops under prefers-reduced-motion (globals).
import React from 'react';
import { cn } from '@/lib/utils';

// Real CSS value (spaces, not Tailwind's underscore syntax) — it is passed through inline style.
const AURORA =
  'repeating-linear-gradient(100deg, #059669 10%, #6ee7b7 15%, #34d399 20%, #a7f3d0 25%, #10b981 30%)';

export function AuroraBackground({
  className,
  showRadialGradient = true,
}: {
  className?: string;
  showRadialGradient?: boolean;
}) {
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}>
      <div
        style={{ ['--aurora' as string]: AURORA }}
        className={cn(
          'aurora-fx absolute -inset-[10px] opacity-45 blur-[14px] will-change-transform dark:opacity-70',
          '[background-image:var(--aurora)] [background-size:300%_200%] [background-position:50%_50%]',
          'after:absolute after:inset-0 after:content-[""] after:[background-image:var(--aurora)] after:[background-size:200%_100%] after:[background-attachment:fixed] after:opacity-60 after:animate-aurora',
          showRadialGradient &&
            '[mask-image:radial-gradient(ellipse_at_100%_0%,black_10%,transparent_70%)]',
        )}
      />
    </div>
  );
}
