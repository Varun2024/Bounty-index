import Link from 'next/link';
import { relativeTime } from '@/lib/format';
import type { stats } from '@/lib/db/queries';

interface ReceiptsProps {
  s: Awaited<ReturnType<typeof stats>> | null;
}

interface Proof {
  label: string;
  value: string;
  desc: string;
  href: string;
  cta: string;
  external?: boolean;
}

// "Why trust this" as a compact proof ledger: four claims, each a native <details> row that
// opens to the evidence and a link to the source. No client JS, keyboard-operable, works on
// touch (R-26/R-32). The first row ships open so the section reads as live, not a blank list.
export function Receipts({ s }: ReceiptsProps) {
  const lastIngest = s?.lastIngestAt ? relativeTime(s.lastIngestAt) : 'daily';

  const proofs: Proof[] = [
    {
      label: 'data',
      value: 'arkadiyt/bounty-targets-data + Immunefi',
      desc: 'A public upstream mirror of five platforms, plus a direct Immunefi scrape, folded into one canonical source. Nothing hand-entered.',
      href: 'https://github.com/arkadiyt/bounty-targets-data',
      cta: 'open the repo',
      external: true,
    },
    {
      label: 'scoring',
      value: 'payout 55 · bounty 20 · fresh 25',
      desc: 'The 0 to 100 hunt score is published in full. It is a sort signal over the index, not a prediction of what you will be paid.',
      href: '/how-scored',
      cta: 'read the formula',
    },
    {
      label: 'freshness',
      value: `ingested ${lastIngest}`,
      desc: 'Daily snapshots, with every scope and reward change diffed into a live, dated log you can read.',
      href: '/whats-new',
      cta: 'see the change log',
    },
    {
      label: 'privacy',
      value: 'no email · no cookies · no ads',
      desc: 'Optional GitHub sign-in, only to sync your watchlist. Analytics are anonymous pageviews, nothing more.',
      href: '/how-it-works',
      cta: 'how it works',
    },
  ];

  return (
    <section className="border-t border-neutral-900">
      <div className="max-w-[1440px] mx-auto px-6 py-14 md:py-16">
        <div className="reveal flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="mono text-[11px] uppercase tracking-widest text-neutral-400 mb-2">Receipts</p>
            <h2 className="mono text-3xl md:text-4xl font-medium tracking-[-0.02em] text-neutral-50">
              Why trust this.
            </h2>
          </div>
          <p className="text-neutral-400 text-sm max-w-sm leading-relaxed md:text-right">
            Everything load-bearing is public. Open a row, follow it to the source, never take my word for it.
          </p>
        </div>

        <div className="mt-8 reveal reveal-delay-1 border border-neutral-900 rounded-2xl bg-neutral-950/40 overflow-hidden">
          {proofs.map((p, i) => (
            <details key={p.label} open={i === 0} className="group border-b border-neutral-900">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 transition hover:bg-neutral-900/40 focus-ring [&::-webkit-details-marker]:hidden">
                <Chevron />
                <span className="mono text-[11px] uppercase tracking-widest text-neutral-400 w-[4.5rem] shrink-0">
                  {p.label}
                </span>
                <span className="mono text-sm text-emerald-300 truncate">{p.value}</span>
              </summary>
              <div className="pb-5 pr-5 pl-[2.9rem]">
                <p className="text-sm text-neutral-300 leading-relaxed max-w-2xl">{p.desc}</p>
                <ProofLink href={p.href} external={p.external}>
                  {p.cta} <span aria-hidden>→</span>
                </ProofLink>
              </div>
            </details>
          ))}

          {/* Who runs this, folded into the ledger's foot so the section stays one object. */}
          <div className="flex flex-col gap-4 bg-neutral-950/60 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-neutral-300 leading-relaxed max-w-xl">
              Built and maintained solo by{' '}
              <a
                href="https://github.com/Varun2024"
                target="_blank"
                rel="noreferrer"
                className="text-emerald-300 hover:text-emerald-200 transition underline underline-offset-4 decoration-emerald-400/30 hover:decoration-emerald-300"
              >
                Varun
              </a>
              . No team, no funding. Something off?{' '}
              <a
                href="https://github.com/Varun2024/Bounty-index/issues"
                target="_blank"
                rel="noreferrer"
                className="text-emerald-300 hover:text-emerald-200 transition underline underline-offset-4 decoration-emerald-400/30 hover:decoration-emerald-300"
              >
                Open an issue
              </a>
              , I read every one.
            </p>
            <div className="flex flex-wrap gap-2 shrink-0">
              <a
                href="https://github.com/Varun2024/Bounty-index"
                target="_blank"
                rel="noreferrer"
                className="focus-ring mono text-xs px-3 py-2 border border-neutral-800 bg-neutral-950/60 rounded-md text-neutral-300 hover:border-neutral-600 hover:bg-neutral-900 transition inline-flex items-center gap-2"
                title="Source code on GitHub"
              >
                <span aria-hidden>★</span> source
              </a>
              <Link
                href="/mcp"
                className="focus-ring mono text-xs px-3 py-2 border border-neutral-800 bg-neutral-950/60 rounded-md text-neutral-300 hover:border-neutral-600 hover:bg-neutral-900 transition"
              >
                MCP <span aria-hidden>→</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Chevron() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0 text-neutral-500 transition-transform group-open:rotate-90 group-hover:text-emerald-300"
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function ProofLink({
  href,
  external,
  children,
}: {
  href: string;
  external?: boolean;
  children: React.ReactNode;
}) {
  const cls =
    'mono text-xs text-emerald-300 hover:text-emerald-200 transition inline-block mt-3 focus-ring rounded';
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" className={cls}>
      {children}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {children}
    </Link>
  );
}
