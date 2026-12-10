import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProgramBySlug, getProgramSnapshots, getSimilarPrograms, getProgramReportStats, getDisclosedReports, type ProgramSnapshot, type SimilarProgram, type DisclosedReportRow } from '@/lib/db/queries';
import { formatPayoutRange, platformLabel, PLATFORM_META, relativeTime } from '@/lib/format';
import { summarizeActivity } from '@/lib/snapshots';
import { faqLd, jsonLdScript, type FaqItem } from '@/lib/structured-data';
import { extractCompanyDomain } from '@/lib/program-domain';
import { ExternalIcon, RssIcon } from '@/app/_ui/icons';
import { SectionHeading } from '@/app/_ui/section-heading';
import { CompareButton } from '@/app/_ui/compare-button';
import { WatchButton } from '@/app/_ui/watch-button';
import { PlatformLogo } from '@/app/_ui/platform-logo';
import { CompanyLogo } from '@/app/_ui/company-logo';
import { ProgramNotes } from '@/app/_ui/program-notes';
import { CommunityReports } from '@/app/_ui/community-reports';
import { ScopeColumn, Tag } from './scope-columns';
import { ScopeFilter } from './scope-filter';
import { ProgramTimeline } from './timeline';
import { ProgramSignalsStrip } from './program-signals';
import { OpportunityBreakdown } from './opportunity-breakdown';
import { RealPayouts } from './real-payouts';
import { INDIVIDUAL_MIN_N, countDisclosedAmounts } from '@/lib/disclosed';
import { opportunityScore } from '@/lib/opportunity';
import { huntScoreTone } from '@/lib/hunt-score-tone';
import { InfoHint } from '@/app/_ui/info-hint';
import { ScopeMixBar } from './scope-mix-bar';
import { SimilarPrograms } from './similar-programs';
import { CopyScope } from './copy-scope';
import { SectionNav } from './section-nav';

// ISR: program data changes once a day via ingest. Serve the shell from CDN for an hour.
// Per-user bits (note, user's own report) are fetched client-side inside their components;
// they never land in the cached HTML. Global report stats are cacheable so they stay here.
export const revalidate = 86400;

// Prerender none, cache each program on-demand (ISR). Without an (empty)
// generateStaticParams a dynamic-param route stays server-rendered every request,
// so revalidate above has no effect — this is what actually enables the cache.
export function generateStaticParams(): { platform: string; slug: string[] }[] {
  return [];
}

interface PageProps {
  params: Promise<{ platform: string; slug: string[] }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { platform, slug } = await params;
  const fullSlug = slug.join('/');
  const result = await getProgramBySlug(platform, fullSlug).catch(() => null);
  if (!result) return { title: 'Program not found · Bounty Index' };
  const { program, scopes } = result;
  const inScope = scopes.filter((s) => s.inScope);
  const platformLabel = program.platform.charAt(0).toUpperCase() + program.platform.slice(1);
  const typeWord = program.offersBounty ? 'Bug Bounty Program' : 'Vulnerability Disclosure Program';
  const payoutBit = formatPayoutForMeta(program.minBounty, program.maxBounty, program.currency ?? 'USD');
  const title = payoutBit
    ? `${program.name} ${typeWord} on ${platformLabel} · Payout ${payoutBit}`
    : `${program.name} ${typeWord} on ${platformLabel}`;
  const description = buildProgramDescription(program.name, platformLabel, program.offersBounty, payoutBit, inScope);
  // Per-program OG card rendered by app/og/[platform]/[...slug]/route.tsx.
  const encodedSlug = program.slug.split('/').map(encodeURIComponent).join('/');
  const ogImage = `/og/${encodeURIComponent(program.platform)}/${encodedSlug}`;
  return {
    title,
    description,
    openGraph: { title, description, type: 'article', images: [{ url: ogImage, width: 1200, height: 630, alt: `${program.name} on ${platformLabel}` }] },
    twitter: { card: 'summary_large_image', title, description, images: [ogImage] },
    alternates: {
      canonical: `/programs/${program.platform}/${program.slug}`,
      types: { 'application/rss+xml': `/rss/programs/${program.platform}/${program.slug}` },
    },
  };
}

function formatPayoutForMeta(min: number | null, max: number | null, currency: string): string {
  const sym = currency === 'EUR' ? '€' : '$';
  const fmt = (n: number): string => {
    if (n >= 1_000_000) return `${sym}${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
    if (n >= 1000) return `${sym}${Math.round(n / 1000)}K`;
    return `${sym}${n}`;
  };
  if (min && max) return `${fmt(min)}–${fmt(max)}`;
  if (max) return `up to ${fmt(max)}`;
  if (min) return `from ${fmt(min)}`;
  return '';
}

interface InScopeItem {
  assetType: string;
}

function buildProgramDescription(
  name: string,
  platformLabel: string,
  offersBounty: boolean,
  payoutBit: string,
  inScope: InScopeItem[],
): string {
  const typeWord = offersBounty ? 'runs a bug bounty program' : 'runs a vulnerability disclosure program';
  const payoutPart = payoutBit ? `, payouts ${payoutBit}` : '';
  const total = inScope.length;
  // Compose an asset-type breakdown like "5 URLs, 2 APIs" — top 3 buckets.
  const buckets = new Map<string, number>();
  for (const s of inScope) buckets.set(s.assetType, (buckets.get(s.assetType) ?? 0) + 1);
  const sorted = [...buckets.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const breakdown = sorted.length
    ? sorted.map(([type, n]) => `${n} ${type}${n === 1 ? '' : 's'}`).join(', ')
    : '';
  const base = `${name} ${typeWord} on ${platformLabel}${payoutPart}. ${total} in-scope asset${total === 1 ? '' : 's'}`;
  const full = breakdown ? `${base}: ${breakdown}.` : `${base}.`;
  // Meta descriptions cap ~160 chars; truncate defensively.
  return full.length > 158 ? full.slice(0, 155) + '…' : full;
}

export default async function ProgramDetailPage({ params }: PageProps) {
  const { platform, slug } = await params;
  const fullSlug = slug.join('/');
  const result = await getProgramBySlug(platform, fullSlug);
  if (!result) notFound();
  const { program, scopes } = result;
  // ponytail: only cacheable (program-global) data runs server-side under ISR. Per-user bits
  // (note, user's own report) are hydrated client-side inside ProgramNotes / CommunityReports
  // so we never bake one viewer's state into another viewer's cached HTML.
  const [snapshots, initialReportStats, similar, disclosedReports] = await Promise.all([
    getProgramSnapshots(program.id).catch(() => [] as ProgramSnapshot[]),
    getProgramReportStats(program.id).catch(() => ({ count: 0, waitingCount: 0, medianFirstResponseDays: null })),
    getSimilarPrograms(program.id, 5).catch(() => [] as SimilarProgram[]),
    getDisclosedReports(program.id).catch(() => [] as DisclosedReportRow[]),
  ]);
  const initialNote = { content: '', updatedAt: null };
  const initialUserReport = null;
  const inScope = scopes.filter((s) => s.inScope);
  const outOfScope = scopes.filter((s) => !s.inScope);
  const platformDot = PLATFORM_META[program.platform]?.dot ?? 'bg-neutral-500';
  const payout = formatPayoutRange(program.minBounty, program.maxBounty, program.currency ?? 'USD');
  // Honest label: a lone max is a ceiling, not "the payout". A band is the stated range.
  const payoutFactLabel = payout
    ? payout.label === 'payout up to'
      ? 'max reward'
      : payout.label === 'payout from'
        ? 'min reward'
        : 'reward band'
    : 'payout';
  const companyDomain = extractCompanyDomain(scopes, program.name);
  const activity = summarizeActivity(snapshots, 7);
  const hasActivity = activity.hasBaseline && (activity.addedCount > 0 || activity.removedCount > 0 || activity.rewardChanged);

  // Asset-type mix + last change: derived, no DB.
  const mixBuckets = new Map<string, number>();
  for (const s of inScope) mixBuckets.set(s.assetType, (mixBuckets.get(s.assetType) ?? 0) + 1);
  const assetTypeMix = [...mixBuckets.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);
  const inScopeIdentifiers = inScope.map((s) => s.identifier);
  // Same score the OpportunityBreakdown panel shows — surfaced in the sticky nav so the verdict
  // stays on screen at any scroll depth.
  const huntScore = opportunityScore({
    maxBounty: program.maxBounty,
    offersBounty: program.offersBounty,
    lastUpdatedAt: program.lastUpdatedAt,
  }).total;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.bountyindex.in';
  const encodedSlug = program.slug.split('/').map(encodeURIComponent).join('/');
  const encodedPlatform = encodeURIComponent(program.platform);
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Programs', item: `${siteUrl}/programs` },
      { '@type': 'ListItem', position: 2, name: platformLabel(program.platform), item: `${siteUrl}/platforms/${encodedPlatform}` },
      { '@type': 'ListItem', position: 3, name: program.name, item: `${siteUrl}/programs/${encodedPlatform}/${encodedSlug}` },
    ],
  };

  // Per-program FAQ: "does X have a bug bounty?" is a real query. Answers are built only
  // from this program's own fields — no claim asserted when the data doesn't support it
  // (e.g. absence of safe-harbor is not stated as "no", since platforms don't all publish it).
  const pLabel = platformLabel(program.platform);
  // payout is { label, value } | null — flatten to a readable string for the FAQ text.
  const payoutText = payout ? (payout.label === 'payout up to' ? `up to ${payout.value}` : payout.value) : '';
  const faqItems: FaqItem[] = [
    {
      question: `Does ${program.name} have a bug bounty program?`,
      answer: program.offersBounty
        ? `Yes, ${program.name} runs a public bug bounty program on ${pLabel}` +
          `${payoutText ? `, with rewards ${payoutText}` : ''}. It currently lists ${inScope.length} in-scope asset${inScope.length === 1 ? '' : 's'}.`
        : `${program.name} runs a public vulnerability disclosure program (VDP) on ${pLabel}. It accepts ` +
          `good-faith security reports but does not offer cash rewards. It lists ${inScope.length} in-scope asset${inScope.length === 1 ? '' : 's'}.`,
    },
    ...(program.offersBounty && payoutText
      ? [{
          question: `How much does ${program.name} pay for bug bounties?`,
          answer: `${program.name}'s published reward range on ${pLabel} is ${payoutText}. Actual payouts depend on severity and scope.`,
        }]
      : []),
    ...(program.safeHarbor && program.safeHarbor !== 'none'
      ? [{
          question: `Does ${program.name} offer safe harbor for security researchers?`,
          answer: `Yes, ${program.name} publishes a safe-harbor clause protecting good-faith security research conducted within the program's scope and rules.`,
        }]
      : []),
  ];

  return (
    <div className="relative">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(faqLd(faqItems)) }}
      />
      {/* Breadcrumb */}
      <div className="border-b border-neutral-900">
        <div className="max-w-[1440px] mx-auto px-6 py-4 mono text-xs flex items-center gap-2">
          <Link href="/programs" className="text-neutral-400 hover:text-neutral-300 transition">programs</Link>
          <span className="text-neutral-700">/</span>
          <Link href={`/platforms/${program.platform}`} className="text-neutral-400 hover:text-neutral-300 transition inline-flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${platformDot}`} />
            {platformLabel(program.platform)}
          </Link>
          <span className="text-neutral-700">/</span>
          <span className="text-emerald-400 truncate">{program.slug}</span>
        </div>
      </div>

      <div className="max-w-[1440px] mx-auto px-6 py-10">
        {/* Hero: identity on the left, a compact key-facts card + primary CTA on the right. */}
        <section className="border-b border-neutral-900 pb-8 reveal">
          <div className="grid lg:grid-cols-[1fr_300px] gap-6 lg:gap-10 items-start">
            {/* Identity */}
            <div className="min-w-0">
              <div className="flex items-start gap-4">
                <CompanyLogo domain={companyDomain} name={program.name} size={48} className="mt-1 shrink-0" />
                <div className="min-w-0">
                  <h1 className="text-3xl md:text-5xl font-semibold tracking-tight text-neutral-50 break-words">{program.name}</h1>
                  <div className="mt-3 mono text-xs text-neutral-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="inline-flex items-center gap-2">
                      <PlatformLogo platform={program.platform} size="sm" />
                      {platformLabel(program.platform)}
                    </span>
                    {program.lastUpdatedAt && (
                      <>
                        <span className="text-neutral-700">·</span>
                        <span>updated {relativeTime(program.lastUpdatedAt)}</span>
                      </>
                    )}
                    {hasActivity && (
                      <>
                        <span className="text-neutral-700">·</span>
                        <span
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-emerald-400/30 bg-emerald-400/[0.06] text-emerald-300"
                          title={`Scope changes in the last ${activity.windowDays} days`}
                        >
                          <span className="w-1 h-1 rounded-full bg-emerald-400" />
                          {activity.addedCount > 0 && <span>+{activity.addedCount}</span>}
                          {activity.removedCount > 0 && <span className="text-amber-300">−{activity.removedCount}</span>}
                          {activity.rewardChanged && <span>reward</span>}
                          <span className="text-neutral-400">· {activity.windowDays}d</span>
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2 mono text-[11px]">
                <Tag active={program.offersBounty}>{program.programType}</Tag>
                {program.offersSwag && <Tag>swag</Tag>}
                {program.managed && <Tag>managed</Tag>}
                {program.submissionState && <Tag>{program.submissionState}</Tag>}
                {program.handle && program.handle !== program.slug && <Tag>@{program.handle}</Tag>}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2">
                <WatchButton programId={program.id} />
                <CompareButton programId={program.id} />
                <Link
                  href={`/settings/discord?program=${program.id}`}
                  className="focus-ring mono text-xs px-3 py-2.5 border border-neutral-700 bg-neutral-900 rounded-md text-neutral-200 hover:text-emerald-300 hover:border-emerald-400/60 hover:bg-neutral-800 transition inline-flex items-center gap-1.5"
                  title="One webhook, this program, forever. Zero emails, because we don't have yours."
                >
                  Discord →
                </Link>
                <a
                  href={`/rss/programs/${program.platform}/${program.slug}`}
                  className="focus-ring mono text-xs px-3 py-2.5 border border-neutral-700 bg-neutral-900 rounded-md text-neutral-200 hover:text-emerald-300 hover:border-emerald-400/60 hover:bg-neutral-800 transition inline-flex items-center gap-1.5"
                  title="RSS feed of this program's scope and reward changes"
                >
                  <RssIcon size={12} /> RSS
                </a>
              </div>
            </div>

            {/* Key facts. The reward band is the one number a hunter scans for, so it leads as a
                hero row; scope / safe harbor / response follow as compact supporting rows. */}
            <div className="w-full">
              <div className="rounded-xl border border-neutral-800 bg-neutral-950/60 overflow-hidden">
                {/* Two scan-first numbers lead the card: the stated reward, and our hunt score —
                    the derived verdict. The full score breakdown sits a short scroll below. */}
                <div className="px-4 py-4 border-b border-neutral-800 bg-neutral-900/50 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <dt className="mono text-[11px] uppercase tracking-widest text-neutral-400">{payoutFactLabel}</dt>
                    <dd className="mono text-xl md:text-2xl text-emerald-300 tabular-nums mt-1.5 leading-tight break-words">
                      {payout ? (
                        <span title="Stated by the program. A ceiling, not a typical or guaranteed payout.">{payout.value}</span>
                      ) : (
                        <span className="text-neutral-400 text-lg">no bounty</span>
                      )}
                    </dd>
                  </div>
                  <div className="shrink-0 text-right">
                    <dt className="mono text-[11px] uppercase tracking-widest text-neutral-400 inline-flex items-center gap-1 justify-end">
                      <a href="#hunt" className="hover:text-emerald-300 transition">hunt score</a>
                      <InfoHint label="What the hunt score means" side="top" align="end">
                        how we rank the index, not an estimate of what you&rsquo;ll earn
                      </InfoHint>
                    </dt>
                    <dd className={`mono text-xl md:text-2xl tabular-nums mt-1.5 leading-tight ${huntScoreTone(huntScore)}`}>{huntScore}</dd>
                  </div>
                </div>
                <dl className="divide-y divide-neutral-800">
                  <KeyFact label="scope">
                    <span className="text-neutral-100">{inScope.length} in</span>
                    <span className="text-neutral-400"> · {outOfScope.length} out</span>
                  </KeyFact>
                  <KeyFact label="safe harbor">
                    <SafeHarborValue value={program.safeHarbor} />
                  </KeyFact>
                  <KeyFact label="response">
                    {initialReportStats.medianFirstResponseDays === null ? (
                      <span className="text-neutral-400">no reports</span>
                    ) : (
                      <>
                        <span className="text-neutral-100">{formatResponseDays(initialReportStats.medianFirstResponseDays)}</span>
                        <span className="text-neutral-400"> median</span>
                      </>
                    )}
                  </KeyFact>
                </dl>
              </div>
              <a
                href={program.url}
                target="_blank"
                rel="noreferrer"
                className="mt-3 w-full focus-ring cta-arrow mono text-sm px-4 py-2.5 bg-emerald-400 text-neutral-950 rounded-md hover:bg-emerald-300 transition shadow-[0_0_40px_-10px] shadow-emerald-400/70 inline-flex items-center justify-center gap-2"
              >
                open program <ExternalIcon size={12} className="arrow" />
              </a>
            </div>
          </div>
        </section>

        <ProgramSignalsStrip snapshots={snapshots} />

        <SectionNav
          hasPayouts={countDisclosedAmounts(disclosedReports) >= INDIVIDUAL_MIN_N}
          hasSimilar={similar.length > 0}
          programName={program.name}
          programUrl={program.url}
          programId={program.id}
          huntScore={huntScore}
        />

        <div id="hunt" className="scroll-mt-28">
          <OpportunityBreakdown
            program={{
              maxBounty: program.maxBounty,
              offersBounty: program.offersBounty,
              lastUpdatedAt: program.lastUpdatedAt,
              firstSeenAt: program.firstSeenAt,
            }}
          />
        </div>

        <RealPayouts
          reports={disclosedReports}
          snapshots={snapshots}
          platform={program.platform}
          statedMax={program.maxBounty}
          statedCurrency={program.currency}
        />

        {/* Derived intelligence first: change history and community response are the signals a hunter
            uses to decide whether a program is worth the hour, so they sit above the raw scope dump
            (which stays one jump away via the sticky section nav). */}
        <div id="changes" className="scroll-mt-28">
          <ProgramTimeline snapshots={snapshots} currency={program.currency ?? 'USD'} />
        </div>

        <div id="community" className="scroll-mt-28">
          <CommunityReports
            programId={program.id}
            programName={program.name}
            initialStats={initialReportStats}
            initialUserReport={initialUserReport}
          />
        </div>

        <ScopeMixBar mix={assetTypeMix} />

        {/* Scope: split columns */}
        <div id="scope" className="mt-10 scroll-mt-28 reveal reveal-delay-1">
          <SectionHeading title="Scope" variant="prominent">
            <CopyScope identifiers={inScopeIdentifiers} />
          </SectionHeading>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <ScopeFilter items={inScope}>
              <ScopeColumn kind="in" items={inScope} />
            </ScopeFilter>
            <ScopeColumn kind="out" items={outOfScope} />
          </div>
        </div>

        <SimilarPrograms items={similar} />

        <div id="notes" className="scroll-mt-28">
          <ProgramNotes programId={program.id} initialNote={initialNote} />
        </div>

        {program.raw != null && (
          <details className="mt-10 group">
            <summary className="mono text-[11px] uppercase tracking-widest text-neutral-400 hover:text-emerald-300 transition cursor-pointer list-none">
              <span className="text-neutral-700 group-open:hidden">▸</span>
              <span className="text-neutral-700 hidden group-open:inline">▾</span>{' '}
              raw source payload
            </summary>
            <pre className="mt-3 mono text-[11px] text-neutral-400 bg-neutral-950/60 border border-neutral-900 rounded-lg p-4 overflow-x-auto max-h-[520px]">
              {JSON.stringify(program.raw, null, 2)}
            </pre>
          </details>
        )}
      </div>
    </div>
  );
}

// One row in the key-facts card: muted label on the left, value on the right.
function KeyFact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
      <dt className="mono text-[11px] uppercase tracking-widest text-neutral-400 shrink-0">{label}</dt>
      <dd className="mono text-sm text-right tabular-nums">{children}</dd>
    </div>
  );
}

// Safe harbor (legal protection for good-faith research) is a top decision signal, so it gets
// a color. Null means the platform doesn't publish it structurally yet.
function SafeHarborValue({ value }: { value: string | null }) {
  if (!value) return <span className="text-neutral-400">unknown</span>;
  const tone = value === 'full' ? 'text-emerald-300' : value === 'partial' ? 'text-amber-300' : 'text-red-400';
  return <span className={tone}>{value}</span>;
}

function formatResponseDays(d: number): string {
  if (d < 1) return '<1d';
  if (d < 10) return `${d.toFixed(1)}d`;
  return `${Math.round(d)}d`;
}

