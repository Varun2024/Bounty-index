'use client';

import { Bar, BarChart, Cell, LabelList, XAxis, YAxis } from 'recharts';
import { CHART } from './chart';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  usePrefersReducedMotion,
  type ChartConfig,
} from './chart-kit';

export interface BucketBar {
  label: string;
  value: number;
  highlight?: boolean; // the band holding the median — the semantic focal point
}

interface BucketBarsProps {
  bars: BucketBar[];
  ariaLabel: string;
  unit?: string; // noun for the hover title, e.g. "payouts"
  heightClass?: string; // retained for call-site compatibility; height now follows the aspect ratio
}

// House distribution chart on Recharts (shadcn chart kit). Designed, not decorative: the median band
// is the single full-accent mark while the rest sit in a solid recessive tint, every non-zero band is
// value-labelled in tabular mono, and empty bands keep a baseline stub (minPointSize) so "zero" reads
// as zero, not missing. Hovering any band reveals its exact count. Colors come through --color-* vars
// so the chart recolors for light mode with no prop juggling.
//
// Fills flow through CSS custom properties, never a raw `fill="color-mix(...)"` attribute: the
// color-mix lives in the property (valid there) and the bar references it with var(), which does
// resolve in a fill attribute.
const CONTEXT_FILL = 'color-mix(in srgb, var(--ck-accent, #34d399) 34%, var(--ck-ring, #0a0a0b))';

const config: ChartConfig = {
  median: { color: CHART.accent },
  context: { color: CONTEXT_FILL },
  empty: { color: CHART.zero },
};

export function BucketBars({ bars, ariaLabel, unit = '' }: BucketBarsProps) {
  const reduced = usePrefersReducedMotion();

  return (
    <figure className="m-0">
      <ChartContainer
        config={config}
        className="aspect-[480/118] w-full"
        role="img"
        aria-label={ariaLabel}
      >
        <BarChart data={bars} margin={{ top: 20, right: 4, bottom: 0, left: 4 }} barCategoryGap="34%">
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: CHART.baseline }}
            tickMargin={8}
            tick={<BandTick bars={bars} />}
            interval={0}
          />
          <YAxis hide domain={[0, 'dataMax']} />
          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent
                hideIndicator
                labelKey="label"
                formatter={(value) => (
                  <span className="mono text-xs text-neutral-200 tabular-nums">
                    {Number(value).toLocaleString()}
                    {unit ? ` ${unit}` : ''}
                  </span>
                )}
              />
            }
          />
          <Bar dataKey="value" radius={[3, 3, 0, 0]} minPointSize={3} isAnimationActive={!reduced}>
            {bars.map((b) => (
              <Cell
                key={b.label}
                fill={b.value === 0 ? 'var(--color-empty)' : b.highlight ? 'var(--color-median)' : 'var(--color-context)'}
              />
            ))}
            <LabelList dataKey="value" content={<ValueLabel bars={bars} />} />
          </Bar>
        </BarChart>
      </ChartContainer>
    </figure>
  );
}

// Tick that colors the median band's label with the accent so the focal band reads before you parse
// the bars. Recharts hands us the band value + x/y; index into `bars` for the highlight flag.
interface TickProps {
  x?: number;
  y?: number;
  payload?: { value: string; index: number };
  bars: BucketBar[];
}
function BandTick({ x = 0, y = 0, payload, bars }: TickProps) {
  const bar = payload ? bars[payload.index] : undefined;
  return (
    <text
      x={x}
      y={y}
      dy={10}
      textAnchor="middle"
      fontSize={10.5}
      className="mono"
      style={{ fill: bar?.highlight ? CHART.accent : CHART.axis }}
    >
      {payload?.value}
    </text>
  );
}

// Value label above each non-zero bar, emerald on the median band, in tabular mono.
interface LabelProps {
  x?: number;
  y?: number;
  width?: number;
  value?: number;
  index?: number;
  bars: BucketBar[];
}
function ValueLabel({ x = 0, y = 0, width = 0, value, index = 0, bars }: LabelProps) {
  if (!value) return null;
  const bar = bars[index];
  return (
    <text
      x={x + width / 2}
      y={y - 6}
      textAnchor="middle"
      fontSize={12}
      className="mono"
      style={{ fill: bar?.highlight ? CHART.accent : CHART.axis, fontVariantNumeric: 'tabular-nums' }}
    >
      {value.toLocaleString()}
    </text>
  );
}
