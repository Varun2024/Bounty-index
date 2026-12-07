'use client';

import { Bar, BarChart, XAxis, YAxis } from 'recharts';
import { CHART, CHART_SERIES } from '@/app/_ui/chart';
import { ChartContainer, ChartTooltip, ChartTooltipContent, usePrefersReducedMotion, type ChartConfig } from '@/app/_ui/chart-kit';

interface ScopeMixBarProps {
  mix: { type: string; count: number }[];
}

// Asset-type → a FIXED slot in the validated categorical ramp (entity-stable: "url" is the same
// blue on every program, never repainted by rank). Unknown types fall to the AA-safe neutral.
// ponytail: a map, not a function — adding a type is one line.
const COLORS: Record<string, string> = {
  url: CHART_SERIES[0], // blue
  api: CHART_SERIES[1], // orange
  wildcard: CHART_SERIES[2], // aqua
  android: CHART_SERIES[3], // yellow
  ios: CHART_SERIES[4], // magenta
  smart_contract: CHART_SERIES[5], // green
  source_code: CHART_SERIES[6], // violet
  hardware: CHART_SERIES[7], // red
  other: CHART.axis, // neutral-400 (was neutral-500 — failed AA)
};

const LABELS: Record<string, string> = {
  wildcard: 'wildcards',
  url: 'urls',
  api: 'apis',
  android: 'android',
  ios: 'ios',
  source_code: 'source',
  hardware: 'hardware',
  smart_contract: 'contracts',
  other: 'other',
};

// A single-row 100%-stacked bar (shadcn chart kit / Recharts), one stacked series per asset type.
// A 1.5px surface-colored stroke keeps adjacent hues separable under colour-vision deficiency — the
// secondary encoding the old flex strip carried as a 2px gap — and the labelled list below is the
// primary read. Hovering a segment shows its exact count and share.
export function ScopeMixBar({ mix }: ScopeMixBarProps) {
  const reduced = usePrefersReducedMotion();
  const total = mix.reduce((sum, b) => sum + b.count, 0);
  if (total === 0) return null;

  // One data row; each present type becomes a stacked series keyed by its type.
  const row: Record<string, number | string> = { name: 'scope' };
  for (const b of mix) row[b.type] = b.count;

  const config: ChartConfig = Object.fromEntries(
    mix.map((b) => [b.type, { label: LABELS[b.type] ?? b.type, color: COLORS[b.type] ?? COLORS.other }]),
  );

  return (
    <section className="mt-6">
      <div className="flex items-baseline justify-between mb-2">
        <p className="mono text-[11px] uppercase tracking-widest text-neutral-400">Attack surface</p>
        <p className="mono text-[11px] uppercase tracking-widest text-neutral-400 tabular-nums">{total} in-scope</p>
      </div>
      <div
        className="rounded-full overflow-hidden border border-neutral-900 bg-neutral-950"
        role="img"
        aria-label={`Scope mix: ${mix.map((b) => `${b.count} ${LABELS[b.type] ?? b.type}`).join(', ')}`}
      >
        <ChartContainer config={config} className="h-2.5 w-full">
          <BarChart layout="vertical" data={[row]} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
            <XAxis type="number" hide domain={[0, total]} />
            <YAxis type="category" dataKey="name" hide />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  formatter={(value, name) => (
                    <span className="mono text-xs text-neutral-200">
                      <span className="tabular-nums text-neutral-100">{Number(value)}</span>{' '}
                      {config[name as string]?.label ?? name} · {((Number(value) / total) * 100).toFixed(0)}%
                    </span>
                  )}
                />
              }
            />
            {mix.map((b) => (
              <Bar
                key={b.type}
                dataKey={b.type}
                stackId="scope"
                fill={`var(--color-${b.type})`}
                stroke={CHART.ring}
                strokeWidth={1.5}
                isAnimationActive={!reduced}
              />
            ))}
          </BarChart>
        </ChartContainer>
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 mono text-[11px]">
        {mix.map((b) => {
          const color = COLORS[b.type] ?? COLORS.other;
          const label = LABELS[b.type] ?? b.type;
          return (
            <li key={b.type} className="inline-flex items-center gap-1.5 text-neutral-400">
              <span aria-hidden className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} />
              <span className="text-neutral-300 tabular-nums">{b.count}</span>
              <span>{label}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
