import type { Metadata } from 'next';
import { FuzzSvg } from '@/app/_ui/fuzz-svg';

export const metadata: Metadata = {
  title: 'MCP server · Bounty Index',
  description:
    'Connect your Claude Desktop, Cursor, or Codex agent to bounty.index over the Model Context Protocol. v2 beta: 18 tools, 3 prompts, 2 resources.',
  alternates: { canonical: '/mcp' },
};

interface Capability {
  name: string;
  desc: string;
  v2?: boolean;
}

const TOOLS: Capability[] = [
  { name: 'search_programs', desc: 'Keyword + platform + reward + asset-type search. Supports opportunity sort.' },
  { name: 'get_program', desc: 'Full record for one program (headers + scope). Optional include_raw.' },
  { name: 'list_scope', desc: 'Just the scope rows, optionally filtered by asset type.' },
  { name: 'scope_lookup', desc: 'Reverse lookup: which programs cover this URL / domain?' },
  { name: 'whats_new', desc: 'Recent scope / reward / safe-harbor diffs across all programs.' },
  { name: 'similar_programs', desc: 'Rank other programs by shared in-scope identifiers.' },
  { name: 'program_timeline', desc: 'Full snapshot timeline for one program.' },
  { name: 'list_platforms', desc: 'Platforms tracked + program count on each.' },
  { name: 'stats', desc: 'Site-wide totals: programs, paying programs, platforms, last ingest.', v2: true },
  { name: 'top_payouts', desc: 'Leaderboard: top N programs by max bounty.', v2: true },
  { name: 'recently_added', desc: 'Programs first seen within the last N days.', v2: true },
  { name: 'trending_programs', desc: 'Highest-paying new additions in a rolling window.', v2: true },
  { name: 'programs_by_ids', desc: 'Bulk fetch up to 100 program summaries by numeric id.', v2: true },
  { name: 'bulk_scope_lookup', desc: 'Reverse-lookup up to 50 assets in one call.', v2: true },
  { name: 'payout_stats', desc: 'Programs ranked by real disclosed-bounty median, with report count and top payout. Typical vs outlier.', v2: true },
  { name: 'subscribe_program', desc: 'Attach a Discord webhook to a program for change alerts. Needs a token.', v2: true },
  { name: 'unsubscribe_program', desc: 'Remove your Discord alert subscriptions for a program. Needs a token.', v2: true },
  { name: 'list_my_subscriptions', desc: 'List the programs you have Discord alerts for. Needs a token.', v2: true },
];

const PROMPTS: Capability[] = [
  { name: 'triage-target', desc: 'Resolve which programs cover an asset, fetch full scope, flag out-of-scope matches.' },
  { name: 'find-high-paying', desc: 'Shortlist high-paying programs by minimum reward and optional asset type.' },
  { name: 'weekly-digest', desc: 'Digest of reward hikes, new in-scope assets, safe-harbor changes.' },
];

const RESOURCES: Capability[] = [
  { name: 'stats://overview', desc: 'Live site-wide totals. Zero-tool-call orientation.' },
  { name: 'program://{platform}/{slug}', desc: 'Bind one program as a resource: headers + in-scope / out-of-scope.', v2: true },
];

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.bountyindex.in';
const MCP_URL_V2 = `${SITE_URL}/api/mcp/v2`;
const MCP_URL_V1 = `${SITE_URL}/api/mcp`;

const CONFIG_SNIPPET = `{
  "mcpServers": {
    "bounty-index": {
      "url": "${MCP_URL_V2}"
    }
  }
}`;

function Card({ item }: { item: Capability }) {
  return (
    <div className="border border-neutral-900 rounded-lg bg-neutral-950/40 px-4 py-3 hover:border-neutral-800 transition">
      <div className="flex items-center gap-2">
        <span className="mono text-sm text-emerald-300 break-all">{item.name}</span>
        {item.v2 && (
          <span className="mono text-[11px] text-emerald-400/70 border border-emerald-400/30 rounded px-1.5 py-0.5 shrink-0">
            v2
          </span>
        )}
      </div>
      <div className="text-neutral-400 text-sm mt-1 leading-snug">{item.desc}</div>
    </div>
  );
}

function SectionLabel({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <div className="flex items-baseline gap-2 mb-3">
      <h2 className="mono text-[11px] uppercase tracking-widest text-neutral-400">{children}</h2>
      {count !== undefined && <span className="mono text-[11px] text-neutral-400">{count}</span>}
    </div>
  );
}

export default function McpPage(): React.JSX.Element {
  return (
    <div className="max-w-[1440px] mx-auto px-6 py-14">
      {/* Masthead — pitch + specs left, Fuzz-on-the-wire illustration right */}
      <section className="grid gap-10 lg:grid-cols-2 lg:gap-16 lg:items-center border-b border-neutral-900 pb-12">
        <div>
          <div className="mono text-[11px] uppercase tracking-widest text-emerald-400/80">
            public beta · v0.2
          </div>
          <h1 className="mt-3 text-4xl md:text-5xl font-semibold tracking-tight text-neutral-50">
            bounty.index MCP
          </h1>
          <p className="mt-4 text-neutral-400 max-w-[52ch] leading-relaxed">
            Connect any MCP client (Claude Desktop, Cursor, Codex) to the index behind this site.
            Reading needs no API key or signup.
          </p>
          <dl className="mt-8 flex flex-wrap gap-x-8 gap-y-4 mono text-[11px]">
            <div>
              <dt className="text-neutral-400">tools</dt>
              <dd className="text-neutral-100 tabular-nums text-base">{TOOLS.length}</dd>
            </div>
            <div>
              <dt className="text-neutral-400">prompts</dt>
              <dd className="text-neutral-100 tabular-nums text-base">{PROMPTS.length}</dd>
            </div>
            <div>
              <dt className="text-neutral-400">resources</dt>
              <dd className="text-neutral-100 tabular-nums text-base">{RESOURCES.length}</dd>
            </div>
            <div>
              <dt className="text-neutral-400">rate limit</dt>
              <dd className="text-neutral-100 tabular-nums text-base">60/min</dd>
            </div>
          </dl>

          <div className="mt-8">
            <div className="mono text-[11px] uppercase tracking-widest text-neutral-400 mb-2">listed on</div>
            <a
              href="https://mcprush.com/to/bounty-index-mcp?ref=badge"
              target="_blank"
              rel="noopener noreferrer"
              title="bounty.index on mcprush"
              className="focus-ring inline-block rounded"
            >
              {/* Live directory score badge served by mcprush; not optimized, so a plain img, not next/image. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img height={20} src="https://mcprush.com/badge/bounty-index-mcp/score.svg" alt="bounty.index MCP score on mcprush" />
            </a>
          </div>
        </div>

        {/* Fuzz, the nose behind the endpoint. Pet him. */}
        <div className="relative aspect-[3/2] overflow-hidden rounded-2xl border border-neutral-900 bg-neutral-950">
          <div aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(55% 55% at 50% 46%, rgba(16,165,111,0.12), transparent 70%)' }} />
          {/* Patched into an agent over the wire: a chip queries Fuzz, data flows down the line. */}
          <div aria-hidden className="absolute inset-0">
            <style>{`
              .mcp-chip{position:absolute;top:calc(50% - 10px);right:13%;width:20px;height:20px;border:1px solid rgba(16,165,111,.55);border-radius:4px;background:rgba(16,165,111,.06)}
              .mcp-chip::before,.mcp-chip::after{content:"";position:absolute;top:5px;bottom:5px;width:1px;background:rgba(16,165,111,.45)}
              .mcp-chip::before{left:6px}.mcp-chip::after{right:6px}
              .mcp-wire{position:absolute;top:calc(50% - 1px);right:17%;width:30%;height:2px;background:linear-gradient(90deg,rgba(16,165,111,.7) 0 26%,transparent 26% 100%);background-size:22px 100%;animation:mcp-flow 1.15s linear infinite}
              @keyframes mcp-flow{to{background-position:-22px 0}}
              @media (prefers-reduced-motion:reduce){.mcp-wire{animation:none;background:linear-gradient(90deg,rgba(16,165,111,.3),transparent)}}
            `}</style>
            <span className="mcp-wire" />
            <span className="mcp-chip" />
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <FuzzSvg mood="idle" pettable sizeClass="w-[180px] h-[180px] md:w-[230px] md:h-[230px]" label="Fuzz, the nose behind the MCP endpoint" />
          </div>
        </div>
      </section>

      <div className="mt-10">
        {/* Endpoint + Config side-by-side on desktop */}
        <section className="grid lg:grid-cols-2 gap-8">
        <div className="min-w-0">
          <SectionLabel>endpoint</SectionLabel>
          <code className="mono text-sm text-emerald-300 break-all bg-neutral-950/60 border border-neutral-900 rounded-lg px-4 py-3 block">
            {MCP_URL_V2}
          </code>
          <p className="mono text-[11px] text-neutral-400 mt-3 leading-relaxed">
            Streamable HTTP · stateless. v1 remains at{' '}
            <code className="text-neutral-300 break-all">{MCP_URL_V1}</code> for existing clients (8 tools, no prompts).
          </p>
        </div>

        <div className="min-w-0">
          <SectionLabel>config</SectionLabel>
          <pre className="mono text-[12px] text-neutral-300 bg-neutral-950/60 border border-neutral-900 rounded-lg p-4 overflow-x-auto">
{CONFIG_SNIPPET}
          </pre>
          <p className="mono text-[11px] text-neutral-400 mt-3 leading-relaxed">
            Same JSON works for Claude Desktop (<code className="text-neutral-300">claude_desktop_config.json</code>)
            and Cursor (<code className="text-neutral-300">~/.cursor/mcp.json</code>). Restart the client.
          </p>
        </div>
      </section>

      {/* Tools — 2-col grid */}
      <section className="mt-14">
        <SectionLabel count={TOOLS.length}>tools</SectionLabel>
        <div className="grid md:grid-cols-2 gap-3">
          {TOOLS.map((t) => <Card key={t.name} item={t} />)}
        </div>
      </section>

      {/* Prompts + Resources — side-by-side */}
      <section className="mt-12 grid lg:grid-cols-[2fr_1fr] gap-8">
        <div>
          <SectionLabel count={PROMPTS.length}>
            prompts <span className="text-emerald-400/60 normal-case tracking-normal">· v2</span>
          </SectionLabel>
          <p className="text-neutral-400 text-sm mb-3 max-w-[58ch] leading-snug">
            Pre-wired workflows your agent invokes by name instead of improvising.
          </p>
          <div className="grid gap-3">
            {PROMPTS.map((p) => <Card key={p.name} item={p} />)}
          </div>
        </div>

        <div>
          <SectionLabel count={RESOURCES.length}>
            resources <span className="text-emerald-400/60 normal-case tracking-normal">· v2</span>
          </SectionLabel>
          <p className="text-neutral-400 text-sm mb-3 leading-snug">
            Live data your agent can bind to without a tool call.
          </p>
          <div className="grid gap-3">
            {RESOURCES.map((r) => <Card key={r.name} item={r} />)}
          </div>
        </div>
      </section>
      </div>
    </div>
  );
}
