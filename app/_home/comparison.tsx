import { FuzzSvg } from '@/app/_ui/fuzz-svg';
import { SectionEyebrow, SectionGlow } from './shared';

interface CompareRow {
  name: string;
  coverage: string;
  lookup: string;
  history: string;
  community: string;
  mcp: string;
  active?: boolean;
}

const COLUMNS: { key: keyof Omit<CompareRow, 'name' | 'active'>; label: string }[] = [
  { key: 'coverage', label: 'Coverage' },
  { key: 'lookup', label: 'Scope lookup' },
  { key: 'history', label: 'Change log' },
  { key: 'community', label: 'Community data' },
  { key: 'mcp', label: 'Agent / MCP' },
];

export function Comparison() {
  const rows: CompareRow[] = [
    { name: 'bounty.index', coverage: '7 of 7 · unified', lookup: '✓ paste a domain', history: '✓ daily + RSS', community: '✓ response times', mcp: '✓ /mcp endpoint', active: true },
    { name: 'HackerOne directory', coverage: '1 of 7', lookup: '✗', history: '✗', community: '✗', mcp: '✗' },
    { name: 'Bugcrowd programs page', coverage: '1 of 7', lookup: '✗', history: '✗', community: '✗', mcp: '✗' },
    { name: 'disclose.io', coverage: 'VDP policies only', lookup: '✗', history: '✗', community: '✗', mcp: '✗' },
    { name: 'bounty-targets-data', coverage: '5 of 7 · raw JSON', lookup: 'grep + jq', history: 'git log', community: '✗', mcp: '✗' },
  ];
  return (
    <section className="border-t border-neutral-900 bg-neutral-950/40 relative overflow-hidden">
      <SectionGlow position="82% 28%" />
      <div className="relative max-w-[1440px] mx-auto px-6 py-20 md:py-28">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16 lg:items-center">
          <div className="reveal">
            <SectionEyebrow n="02" label="Why this exists" />
            <h2 className="mono mt-6 text-4xl md:text-5xl font-medium tracking-[-0.02em] text-neutral-50">
              Every alternative is <span className="text-neutral-400">fragmented.</span>
            </h2>
            {/* Rhetorical turn with real weight: the critique recedes (muted), the payoff lands bright
                + accented, so the section reads as a verdict, not a paragraph. */}
            <p className="mt-5 text-lg text-neutral-300 leading-snug">
              Platforms list only their own. Directories show policies, not live scope. Raw JSON means
              living in <code className="mono text-neutral-200">jq</code>.{' '}
              <span className="text-neutral-400">
                Not one does it for you: what moved overnight, whether a domain is in scope, or an answer your agent reads over{' '}
                <code className="mono text-neutral-400">MCP</code>.
              </span>
            </p>
            <p className="mt-4 text-lg md:text-xl text-neutral-100 font-medium leading-snug">
              This does all of it. <span className="text-emerald-300">Every platform, free, no account.</span>
            </p>
          </div>

          {/* Fuzz holds the one unified index. The panel is his stage: dark ground, a faint
              emerald glow, the living hound centered. Pet him. */}
          <div className="reveal reveal-delay-1 relative aspect-[4/3] overflow-hidden rounded-2xl border border-neutral-900 bg-neutral-950">
            <div aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(55% 52% at 50% 44%, rgba(16,165,111,0.12), transparent 70%)' }} />
            {/* The fragmented alternatives: scattered, disconnected, dim, drifting at the edges. */}
            <div aria-hidden className="absolute inset-0">
              <style>{`
                .cmp-frag{position:absolute;width:24px;height:24px;border:1px solid #2a2a30;border-radius:6px;background:rgba(255,255,255,.02);opacity:.55;animation:cmp-drift 7s ease-in-out infinite}
                @keyframes cmp-drift{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-7px) rotate(3deg)}}
                @media (prefers-reduced-motion:reduce){.cmp-frag{animation:none}}
              `}</style>
              <span className="cmp-frag" style={{ top: '14%', left: '11%' }} />
              <span className="cmp-frag" style={{ top: '70%', left: '15%', animationDelay: '-2s' }} />
              <span className="cmp-frag" style={{ top: '20%', right: '13%', animationDelay: '-4s' }} />
              <span className="cmp-frag" style={{ top: '64%', right: '11%', animationDelay: '-1s' }} />
              <span className="cmp-frag" style={{ top: '44%', right: '7%', animationDelay: '-3.2s' }} />
            </div>
            <div className="absolute inset-0 flex items-center justify-center">
              <FuzzSvg mood="idle" pettable sizeClass="w-[190px] h-[190px] md:w-[250px] md:h-[250px]" label="Fuzz, keeping one unified index" />
            </div>
          </div>
        </div>

        {/* Mobile: card stack */}
        <div className="mt-10 md:hidden space-y-3">
          {rows.map((r) => (
            <div
              key={r.name}
              className={`relative border rounded-xl overflow-hidden ${
                r.active
                  ? 'border-emerald-400/40 bg-emerald-400/[0.04]'
                  : 'border-neutral-900 bg-neutral-950/60'
              }`}
            >
              {r.active && <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-emerald-400" />}
              <div className="px-4 py-3 border-b border-neutral-900 flex items-center gap-2">
                {r.active && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
                <span className={r.active ? 'text-emerald-300 font-medium' : 'text-neutral-100'}>{r.name}</span>
              </div>
              <dl className="divide-y divide-neutral-900 text-sm">
                {COLUMNS.map((col) => (
                  <div key={col.key} className="flex items-center justify-between px-4 py-2.5">
                    <dt className="text-xs text-neutral-400">{col.label}</dt>
                    <dd className={`mono text-xs ${cellColor(r[col.key], r.active)}`}>{r[col.key]}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>

        {/* Desktop: table */}
        <div className="mt-10 border border-neutral-900 rounded-xl overflow-hidden bg-neutral-950/60 hidden md:block">
          <div className="grid grid-cols-[1.4fr_1.1fr_1.1fr_1fr_1.2fr_1.1fr] text-xs text-neutral-400 border-b border-neutral-900 bg-neutral-950">
            <div className="px-5 py-3.5">Source</div>
            {COLUMNS.map((col) => (
              <div key={col.key} className="px-4 py-3.5">{col.label}</div>
            ))}
          </div>
          {rows.map((r) => (
            <div
              key={r.name}
              className={`grid grid-cols-[1.4fr_1.1fr_1.1fr_1fr_1.2fr_1.1fr] text-sm border-b border-neutral-900 last:border-b-0 ${
                r.active ? 'bg-emerald-400/[0.04] relative' : ''
              }`}
            >
              {r.active && <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-emerald-400" />}
              <div className={`px-5 py-3 ${r.active ? 'text-emerald-300 font-medium' : 'text-neutral-100'}`}>
                {r.active ? (
                  <span className="inline-flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    {r.name}
                  </span>
                ) : (
                  r.name
                )}
              </div>
              {COLUMNS.map((col) => (
                <CompareCell key={col.key} value={r[col.key]} active={r.active} />
              ))}
            </div>
          ))}
        </div>

        {/* One-line verdict so the table lands a conclusion, not just data. */}
        <p className="mt-5 text-sm text-neutral-400">
          <span className="text-emerald-300 font-medium">bounty.index</span> is the only one that does all five, across all seven platforms, in one place.
        </p>
      </div>
    </section>
  );
}

// On the active (bounty.index) row every cell reads emerald, descriptor cells like
// "7 of 7 · unified" included, so the winning row's strongest value isn't dimmer than
// its own checkmarks. One map, shared by the mobile card stack and the desktop table.
function cellColor(value: string, active?: boolean): string {
  if (value === '✗') return 'text-neutral-700';
  if (active) return 'text-emerald-300';
  return value.startsWith('✓') ? 'text-emerald-400/80' : 'text-neutral-400';
}

function CompareCell({ value, active }: { value: string; active?: boolean }) {
  return <div className={`px-4 py-3 mono text-xs ${cellColor(value, active)}`}>{value}</div>;
}
