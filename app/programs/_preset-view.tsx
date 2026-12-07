import Link from 'next/link';
import { listPrograms, type ProgramFilters } from '@/lib/db/queries';
import { formatBounty, platformLabel } from '@/lib/format';
import { PlatformLogo } from '@/app/_ui/platform-logo';
import { faqLd, jsonLdScript, type FaqItem } from '@/lib/structured-data';

export interface PresetViewProps {
  h1: string;
  intro: string;
  filters: ProgramFilters;
  fullFilterHref: string;
  // Answer-first lead sentence built from the live total. Rendered before the intro so
  // answer engines can lift a direct, numeric answer ("There are N …") as the first line.
  answer?: (total: number) => string;
  // Optional FAQ, built from the live total so answers can cite the current count.
  // Emitted as FAQPage JSON-LD and a visible list: the pattern that wins answer-engine
  // citations ("how many bug bounty programs accept API testing?").
  faq?: (total: number) => FaqItem[];
}

// Shared body for pretty-URL preset pages. Renders unique content at each preset URL so
// search engines can index the H1 and description — the exact query-based /programs URL
// stays reachable via the "browse all with filters" link.
export async function PresetView({ h1, intro, filters, fullFilterHref, answer, faq }: PresetViewProps) {
  const { rows, total } = await listPrograms({ ...filters, pageSize: 20 }).catch(() => ({ rows: [], total: 0 }));
  const faqItems = faq ? faq(total) : [];

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-10 md:py-14">
      <header className="mb-10">
        <p className="mono text-[11px] uppercase tracking-widest text-neutral-400 mb-3">Preset</p>
        <h1 className="text-3xl md:text-5xl font-semibold tracking-tight text-neutral-50 leading-tight">{h1}</h1>
        {answer && total > 0 && (
          <p className="mt-5 text-lg text-neutral-200 max-w-2xl leading-relaxed">{answer(total)}</p>
        )}
        <p className="mt-4 text-neutral-400 max-w-2xl leading-relaxed">{intro}</p>
        <div className="mt-6 mono text-xs text-neutral-400 inline-flex items-center gap-3">
          <span className="tabular-nums text-neutral-100">{total.toLocaleString()}</span>
          <span>matching programs</span>
        </div>
      </header>

      {rows.length === 0 ? (
        <p className="mono text-xs text-neutral-400">no programs match this preset yet</p>
      ) : (
        <>
          <div className="border border-neutral-900 rounded-lg overflow-hidden bg-neutral-950/40">
            <table className="w-full">
              <thead>
                <tr className="border-b border-neutral-900 bg-neutral-950/60">
                  <th className="text-left px-5 py-3 mono text-[11px] uppercase tracking-widest text-neutral-400 font-normal">Program</th>
                  <th className="hidden md:table-cell text-left px-5 py-3 mono text-[11px] uppercase tracking-widest text-neutral-400 font-normal w-40">Platform</th>
                  <th className="text-right px-5 py-3 mono text-[11px] uppercase tracking-widest text-neutral-400 font-normal w-28">Reward</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="group border-b border-neutral-900 last:border-b-0 hover:bg-neutral-900/40 transition">
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/programs/${p.platform}/${p.slug}`}
                        className="text-neutral-100 group-hover:text-emerald-400 transition font-medium"
                      >
                        {p.name}
                      </Link>
                    </td>
                    <td className="hidden md:table-cell px-5 py-3.5">
                      <span className="inline-flex items-center gap-2 mono text-xs text-neutral-400">
                        <PlatformLogo platform={p.platform} size="sm" />
                        {platformLabel(p.platform)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right mono text-sm tabular-nums">
                      <span className={p.maxBounty ? 'text-emerald-300' : 'text-neutral-400'}>
                        {formatBounty(p.maxBounty, p.currency ?? 'USD')}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-8 flex items-center justify-between mono text-xs">
            <span className="text-neutral-400">
              showing {rows.length} of {total.toLocaleString()}
            </span>
            <Link
              href={fullFilterHref}
              className="cta-arrow text-emerald-400 hover:text-emerald-300 transition inline-flex items-center gap-1.5"
            >
              browse all with filters <span className="arrow">→</span>
            </Link>
          </div>
        </>
      )}

      {faqItems.length > 0 && (
        <section className="mt-16 pt-10 border-t border-neutral-900" aria-labelledby="preset-faq">
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: jsonLdScript(faqLd(faqItems)) }}
          />
          <h2 id="preset-faq" className="text-xl font-semibold tracking-tight text-neutral-100 mb-6">
            Frequently asked
          </h2>
          <dl className="space-y-6 max-w-2xl">
            {faqItems.map((item) => (
              <div key={item.question}>
                <dt className="text-neutral-100 font-medium">{item.question}</dt>
                <dd className="mt-2 text-neutral-400 leading-relaxed">{item.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}
