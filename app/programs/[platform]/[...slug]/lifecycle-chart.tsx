'use client';

import { Area, ComposedChart, Line, XAxis, YAxis } from 'recharts';
import { CHART, CHART_STATUS } from '@/app/_ui/chart';
import { ChartContainer, ChartTooltip, ChartTooltipContent, usePrefersReducedMotion, type ChartConfig } from '@/app/_ui/chart-kit';

// Snapshot-event kinds. Classified server-side (timeline.tsx, which has the diff logic); this chart
// only renders. Exported as a type so the server classifier stays in step with the fills below.
export type EventKind = 'first' | 'add' | 'remove' | 'both' | 'reward' | 'quiet';

export interface LifecyclePoint {
  date: string; // ISO yyyy-mm-dd
  count: number;
  kind: EventKind;
}

interface LifecycleChartProps {
  points: LifecyclePoint[];
  durationDays: number;
  peak: number;
  yTop: number;
}

// Point fill per event kind, from the shared chart vocabulary: accent for scope added, warn for
// removed, info when the payout amount shifted, muted axis-grey for the baseline snapshot, zero-grey
// for a snapshot that carried no meaningful diff.
const KIND_FILL: Record<EventKind, string> = {
  first: CHART.axis,
  add: CHART.accent,
  remove: CHART_STATUS.warn,
  both: CHART.accent,
  reward: CHART_STATUS.info,
  quiet: CHART.zero,
};

function labelFor(kind: EventKind): string {
  switch (kind) {
    case 'first':
      return 'first indexed';
    case 'add':
      return 'scope added';
    case 'remove':
      return 'scope removed';
    case 'both':
      return 'scope added + removed';
    case 'reward':
      return 'reward change';
    case 'quiet':
      return 'metadata change';
  }
}

const config: ChartConfig = { count: { label: 'in-scope', color: CHART.accent } };

// In-scope asset count over time (shadcn chart kit / Recharts): a smooth accent area + line, with
// each snapshot a dot colored by what changed then. Hovering a point shows the date, the count, and
// the event. Server-rendered SVG before; now a thin client chart fed precomputed points so the diff
// logic stays on the server.
export function LifecycleChart({ points, durationDays, peak, yTop }: LifecycleChartProps) {
  const reduced = usePrefersReducedMotion();
  const startLabel = points[0]?.date ?? '';
  const endLabel = points[points.length - 1]?.date ?? '';

  return (
    <div className="mb-4 border border-neutral-800 rounded-lg bg-neutral-950/40 p-3">
      <div className="flex items-baseline justify-between mb-1.5 px-1">
        <span className="mono text-[11px] uppercase tracking-widest text-neutral-400">
          in-scope over <span className="text-neutral-300 tabular-nums">{durationDays}d</span>
        </span>
        <span className="mono text-[11px] uppercase tracking-widest text-neutral-400 tabular-nums">
          peak <span className="text-neutral-300">{peak}</span>
        </span>
      </div>
      <ChartContainer
        config={config}
        className="aspect-[900/160] w-full"
        role="img"
        aria-label={`In-scope asset count over ${durationDays} days, ${points.length} snapshots`}
      >
        <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
          <defs>
            <linearGradient id="lifecycleArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART.accent} stopOpacity={0.28} />
              <stop offset="100%" stopColor={CHART.accent} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="date"
            ticks={[startLabel, endLabel]}
            tickLine={false}
            axisLine={{ stroke: CHART.baseline }}
            tickMargin={8}
            tick={{ fontSize: 10, fill: CHART.axis, fontFamily: 'ui-monospace, monospace' }}
            interval="preserveStartEnd"
          />
          <YAxis
            domain={[0, yTop]}
            ticks={[0, yTop]}
            width={24}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 9, fill: CHART.axis, fontFamily: 'ui-monospace, monospace' }}
          />
          <ChartTooltip
            cursor={{ stroke: CHART.baseline }}
            content={
              <ChartTooltipContent
                labelKey="date"
                formatter={(value, _name, item) => (
                  <span className="mono text-xs text-neutral-200">
                    <span className="tabular-nums text-neutral-100">{Number(value)}</span> in-scope ·{' '}
                    {labelFor((item?.payload?.kind as EventKind) ?? 'quiet')}
                  </span>
                )}
              />
            }
          />
          <Area
            type="monotone"
            dataKey="count"
            stroke="none"
            fill="url(#lifecycleArea)"
            isAnimationActive={!reduced}
          />
          <Line
            type="monotone"
            dataKey="count"
            stroke={CHART.accent}
            strokeWidth={2}
            isAnimationActive={!reduced}
            dot={<EventDot />}
            activeDot={{ r: 4, stroke: CHART.ring, strokeWidth: 1.5 }}
          />
        </ComposedChart>
      </ChartContainer>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 px-1 mono text-[11px] text-neutral-400">
        <LegendDot color={KIND_FILL.first} label="first indexed" />
        <LegendDot color={KIND_FILL.add} label="scope added" />
        <LegendDot color={KIND_FILL.remove} label="scope removed" />
        <LegendDot color={KIND_FILL.reward} label="reward change" />
      </div>
    </div>
  );
}

// Per-snapshot dot, colored by the event kind, ringed in the surface color so overlapping points stay
// separable. Recharts passes cx/cy and the datum as payload.
interface DotProps {
  cx?: number;
  cy?: number;
  payload?: LifecyclePoint;
}
function EventDot({ cx, cy, payload }: DotProps) {
  if (cx == null || cy == null || !payload) return null;
  const kind = payload.kind;
  const r = kind === 'first' || kind === 'quiet' ? 2.6 : 3.4;
  return <circle cx={cx} cy={cy} r={r} strokeWidth={1.5} style={{ fill: KIND_FILL[kind], stroke: CHART.ring }} />;
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-block w-1.5 h-1.5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}
