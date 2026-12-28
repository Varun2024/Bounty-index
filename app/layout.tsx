import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

// The brand's monospace voice. The whole site is already mono-forward (labels, data, tables,
// the index itself), but it rendered in the OS default (Menlo/Consolas). IBM Plex Mono makes the
// "data tool / terminal" identity a deliberate, legible choice that holds up at the 10-11px label
// sizes this UI leans on. One webfont only; body prose stays on the system sans stack.
const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-plex-mono',
  display: 'swap',
});
import { Logo } from './_ui/logo';
import { GlobalKeyboard } from './_ui/global-keyboard';
import { Toaster } from './_ui/toast';
import { CompareTray } from './_ui/compare-tray';
import { PlatformLogo } from './_ui/platform-logo';
import { UserMenu } from './_ui/user-menu';
import { SiteNav } from './_ui/nav-menu';
import { CommandPalette } from './_ui/command-palette';
import { ShortcutsHelp } from './_ui/shortcuts-help';
import { NavProgress } from './_ui/nav-progress';
import { SupportNudge } from './_ui/support-nudge';
import { FeedbackTab } from './_ui/feedback-dialog';
import { FeedbackNudge } from './_ui/feedback-nudge';
import { FuzzWhisper } from './_ui/fuzz-whisper';
import { Suspense } from 'react';
import { SessionProvider } from './_ui/session-provider';
import { AuthSync } from './_ui/auth-sync';
import { DegradedBanner } from './_ui/degraded-banner';
import { RestoredBanner } from './_ui/restored-banner';
import { AnnouncementStrip } from './_ui/announcement-strip';
import { ThemeToggle } from './_ui/theme-toggle';
import { GithubStar } from './_ui/github-star';
import { getSiteConfig, activeAnnouncements } from '@/lib/site-config';

// Dark is the default (design.md is dark-first). Only an explicit stored 'light' opts out;
// anything else, including no preference and a light system setting, resolves to dark. The
// CSS light override is guarded by html:not(.dark), so adding 'dark' here wins over the
// prefers-color-scheme media query.
const THEME_INIT = `(function(){try{var t=localStorage.getItem('theme');document.documentElement.classList.add(t==='light'?'light':'dark');}catch(e){document.documentElement.classList.add('dark');}})();`;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: 'Bounty Index: every bug bounty program, filterable',
  description: 'Every public bug bounty program on HackerOne, Bugcrowd, Intigriti, YesWeHack, Federacy, Immunefi, and HackenProof, filterable by scope, payout, and asset type.',
  alternates: { canonical: '/' },
  verification: {
    google: 'npK_dP6YyX19gt_ROU1Riz9bMkua551DZF847Yx2xTQ',
  },
  openGraph: {
    title: 'bounty.index: every public bounty, one index',
    description: 'Every public bug bounty program across eight platforms, filterable by scope, payout, and asset type.',
    type: 'website',
    siteName: 'bounty.index',
    images: [{ url: '/og/default', width: 1200, height: 630, alt: 'bounty.index: every public bounty, one index' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'bounty.index: every public bounty, one index',
    description: 'Every public bug bounty program across eight platforms.',
    images: ['/og/default'],
  },
};

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.bountyindex.in';

// Live GitHub star count for the nav button. Cached for an hour so we don't hit GitHub's
// unauthenticated rate limit from the Worker egress IP; null on any failure so the button
// still renders (just without a number). Generic User-Agent: never leak site/user identity.
async function getGithubStars(): Promise<number | null> {
  try {
    const res = await fetch('https://api.github.com/repos/Varun2024/Bounty-index', {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'bounty-index-site' },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { stargazers_count?: unknown };
    return typeof data.stargazers_count === 'number' ? data.stargazers_count : null;
  } catch {
    return null;
  }
}

const WEBSITE_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'bounty.index',
  url: SITE_URL,
  description: 'Aggregated index of every public bug bounty program across HackerOne, Bugcrowd, Intigriti, YesWeHack, Federacy, Immunefi, and HackenProof.',
  potentialAction: {
    '@type': 'SearchAction',
    target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/programs?q={search_term_string}` },
    'query-input': 'required name=search_term_string',
  },
};

const ORG_LD = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'bounty.index',
  url: SITE_URL,
  logo: `${SITE_URL}/icon-512.png`,
};

interface RootLayoutProps {
  children: React.ReactNode;
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mono text-[11px] uppercase tracking-widest text-neutral-400 mb-4">{title}</p>
      <ul className="space-y-2.5">{children}</ul>
    </div>
  );
}

function FooterLink({
  href,
  children,
  external,
  platform,
}: {
  href: string;
  children: React.ReactNode;
  external?: boolean;
  platform?: string;
}) {
  const props = external ? { target: '_blank', rel: 'noreferrer noopener' } : {};
  return (
    <li>
      <a
        href={href}
        {...props}
        className="text-sm text-neutral-400 hover:text-emerald-400 transition inline-flex items-center gap-2.5 focus-ring rounded"
      >
        {platform && <PlatformLogo platform={platform} size="sm" />}
        {children}
      </a>
    </li>
  );
}

export default async function RootLayout({ children }: RootLayoutProps) {
  const [config, githubStars] = await Promise.all([getSiteConfig(), getGithubStars()]);
  return (
    <html lang="en" className={`h-full antialiased ${plexMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body className="min-h-full flex flex-col bg-background text-neutral-200 font-sans">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-3 focus:py-1.5 focus:rounded-md focus:bg-emerald-400 focus:text-neutral-950 focus:text-sm focus:font-medium focus:shadow-lg"
        >
          Skip to content
        </a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE_LD) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG_LD) }}
        />
        <SessionProvider>
        <Suspense fallback={null}><NavProgress /></Suspense>
        <header className="sticky top-0 z-20 backdrop-blur-md bg-background/80 border-b border-neutral-900" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="max-w-[1440px] mx-auto px-4 md:px-6 h-14 flex items-center justify-between">
            <Link href="/" className="mono text-sm tracking-tight flex items-center gap-2.5 group focus-ring rounded-md py-1 -my-1">
              <Logo size={22} className="text-neutral-400 group-hover:text-neutral-300 transition" />
              <span className="text-neutral-100 group-hover:text-emerald-400 transition">bounty.index</span>
            </Link>
            <div className="flex items-center gap-1 md:gap-2 text-sm">
              <SiteNav />
              <span className="ml-1 md:ml-2">
                <CommandPalette />
              </span>
              <span className="ml-1.5 md:ml-3 md:pl-3 md:border-l md:border-neutral-800 inline-flex items-center gap-2">
                <ThemeToggle />
                <UserMenu />
                <GithubStar count={githubStars} />
              </span>
            </div>
          </div>
        </header>
        <DegradedBanner {...config.degradedBanner} />
        <RestoredBanner {...config.restoredBanner} />
        <AnnouncementStrip announcements={activeAnnouncements(config)} />
        <main id="main" className="flex-1">{children}</main>
        <GlobalKeyboard />
        <Toaster />
        <ShortcutsHelp />
        <SupportNudge settings={config.supportNudge} />
        <FeedbackTab />
        <FeedbackNudge settings={config.feedbackNudge} />
        <FuzzWhisper />
        <CompareTray />
        <AuthSync />

        {/* Featured-on strip. Keeps badges out of the footer, breathes on all screen sizes. */}
        <section className="border-t border-neutral-900 bg-neutral-950/40">
          <div className="max-w-[1440px] mx-auto px-6 py-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <p className="text-sm text-neutral-400 shrink-0">
              Featured on
            </p>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4 md:justify-end">
              <a
                href="https://www.producthunt.com/products/bounty-index?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-bounty-index"
                target="_blank"
                rel="noreferrer noopener"
                className="focus-ring rounded opacity-90 hover:opacity-100 transition"
                aria-label="Bounty Index on Product Hunt"
              >
                <Image
                  src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1218125&theme=dark&t=1786208999205"
                  alt="Bounty Index on Product Hunt"
                  width={200}
                  height={43}
                  unoptimized
                />
              </a>
              <a
                href="https://launchleague.xyz/?product=bounty-index"
                target="_blank"
                rel="noreferrer noopener"
                className="focus-ring rounded opacity-90 hover:opacity-100 transition"
                aria-label="Launching on LaunchLeague"
              >
                <Image
                  src="https://cdn.launchleague.xyz/site-images/badges/badge-dark.svg"
                  alt="Launching on LaunchLeague"
                  width={220}
                  height={48}
                  unoptimized
                />
              </a>
              <a
                href="https://www.launchpact.io/startups?utm_source=badge&utm_medium=embed&utm_campaign=directory-badge"
                target="_blank"
                rel="noreferrer noopener"
                className="focus-ring rounded opacity-90 hover:opacity-100 transition"
                aria-label="Listed on LaunchPact"
              >
                <Image
                  src="https://www.launchpact.io/badge-listed.png"
                  alt="Listed on LaunchPact"
                  width={180}
                  height={60}
                  unoptimized
                />
              </a>
            </div>
          </div>
        </section>

        <footer className="dark-stage border-t border-neutral-900 relative overflow-hidden">
          {/* Atmospheric field of scent-trails and glowing bugs. The art fades to black along its
              top (baked in) so it melts into the page; the gradient scrim keeps the lede readable up
              top and lets the glows breathe toward the bottom. */}
          <div className="pointer-events-none absolute inset-0" aria-hidden>
            <Image src="/footer-bg.webp" alt="" fill sizes="100vw" className="object-cover object-bottom" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a0b] via-[#0a0a0b]/70 to-[#0a0a0b]/10" />
          </div>

          <div className="relative max-w-[1440px] mx-auto px-6 pt-20 pb-10">
            {/* Lede: the name returns at size, with the real update channels (no fake newsletter). */}
            <div className="grid gap-12 lg:grid-cols-[1.25fr_1fr] lg:gap-16 pb-14">
              <div>
                <Link href="/" className="mono tracking-tight inline-flex items-center gap-3 group focus-ring rounded-md">
                  <Logo size={30} className="text-neutral-300 group-hover:text-neutral-100 transition" />
                  <span className="text-2xl text-neutral-100 group-hover:text-emerald-400 transition">bounty.index</span>
                </Link>
                <p className="mt-5 text-xl md:text-2xl text-neutral-200 leading-snug max-w-md">
                  Every public bounty program, one index. Fuzz stays on the scent so you don&rsquo;t have to.
                </p>
                <div className="mt-5 flex items-center gap-2.5">
                  <Image src="/fuzz.png" alt="" width={36} height={36} className="w-9 h-9 opacity-90" />
                  <span className="mono text-[11px] text-neutral-400">Fuzz, your scope hound.</span>
                </div>
              </div>

              <div className="lg:justify-self-end lg:text-right">
                <p className="text-sm text-neutral-400">Ship notes, new platforms, outages. Pick a channel:</p>
                <div className="mt-4 flex flex-wrap gap-2.5 lg:justify-end">
                  <a
                    href="https://x.com/TheV_Stack"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-2 text-sm text-neutral-200 px-3 py-2 rounded-md border border-neutral-800 bg-neutral-950/60 hover:text-emerald-300 hover:border-emerald-400/40 transition focus-ring"
                  >
                    <svg aria-hidden viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    </svg>
                    Follow on X
                  </a>
                  <a
                    href="/settings/discord"
                    className="inline-flex items-center gap-2 text-sm text-neutral-200 px-3 py-2 rounded-md border border-neutral-800 bg-neutral-950/60 hover:text-emerald-300 hover:border-emerald-400/40 transition focus-ring"
                  >
                    <svg aria-hidden viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
                      <path d="M20.317 4.369a19.79 19.79 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 00-.041-.106 13.1 13.1 0 01-1.872-.892.077.077 0 01-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 01.077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 01.078.009c.12.099.246.198.373.292a.077.077 0 01-.006.127 12.3 12.3 0 01-1.873.892.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.84 19.84 0 006.002-3.03.077.077 0 00.032-.057c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                    </svg>
                    Discord alerts
                  </a>
                  <a
                    href="/whats-new.xml"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-2 text-sm text-neutral-200 px-3 py-2 rounded-md border border-neutral-800 bg-neutral-950/60 hover:text-emerald-300 hover:border-emerald-400/40 transition focus-ring"
                  >
                    <svg aria-hidden viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 11a9 9 0 019 9M4 4a16 16 0 0116 16" />
                      <circle cx="5" cy="19" r="1.5" fill="currentColor" stroke="none" />
                    </svg>
                    Changelog RSS
                  </a>
                </div>
                <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm lg:justify-end">
                  <a
                    href="mailto:varunshukla747@gmail.com"
                    className="inline-flex items-center gap-2 text-neutral-400 hover:text-emerald-400 transition focus-ring rounded"
                  >
                    <svg aria-hidden viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <path d="m3 7 9 6 9-6" />
                    </svg>
                    varunshukla747@gmail.com
                  </a>
                  <a
                    href="https://buymeacoffee.com/varun_builds"
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-2 mono text-xs px-3 py-2 cta rounded-md focus-ring"
                  >
                    buy me a coffee
                  </a>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-x-8 gap-y-10 border-t border-neutral-900/70 pt-12">
              <FooterCol title="Browse">
                <FooterLink href="/programs">Programs</FooterLink>
                <FooterLink href="/compare">Compare</FooterLink>
                <FooterLink href="/watchlist">Watchlist</FooterLink>
                <FooterLink href="/scope-lookup">Scope lookup</FooterLink>
                <FooterLink href="/stats">Stats</FooterLink>
              </FooterCol>

              <FooterCol title="By category">
                <FooterLink href="/programs/newest">Newest</FooterLink>
                <FooterLink href="/programs/paying">Paying</FooterLink>
                <FooterLink href="/programs/api">API</FooterLink>
                <FooterLink href="/programs/web">Web apps</FooterLink>
                <FooterLink href="/programs/mobile">Mobile apps</FooterLink>
                <FooterLink href="/programs/smart-contract">Smart contract</FooterLink>
                <FooterLink href="/programs/source-code">Source code</FooterLink>
                <FooterLink href="/programs/hardware">Hardware / IoT</FooterLink>
                <FooterLink href="/programs/wildcard">Wildcard scope</FooterLink>
                <FooterLink href="/programs/safe-harbor">Safe harbor</FooterLink>
              </FooterCol>

              <FooterCol title="Track">
                <FooterLink href="/whats-new">What&rsquo;s new</FooterLink>
                <FooterLink href="/reward-changes">Reward changes</FooterLink>
                <FooterLink href="/feed">New programs</FooterLink>
                <FooterLink href="/settings/discord">Discord alerts</FooterLink>
                <FooterLink href="/how-scored">Hunt score</FooterLink>
              </FooterCol>

              <FooterCol title="Platforms">
                <FooterLink href="/programs?platform=hackerone" platform="hackerone">HackerOne</FooterLink>
                <FooterLink href="/programs?platform=bugcrowd" platform="bugcrowd">Bugcrowd</FooterLink>
                <FooterLink href="/programs?platform=intigriti" platform="intigriti">Intigriti</FooterLink>
                <FooterLink href="/programs?platform=yeswehack" platform="yeswehack">YesWeHack</FooterLink>
                <FooterLink href="/programs?platform=federacy" platform="federacy">Federacy</FooterLink>
                <FooterLink href="/programs?platform=immunefi" platform="immunefi">Immunefi</FooterLink>
                <FooterLink href="/programs?platform=hackenproof" platform="hackenproof">HackenProof</FooterLink>
                <FooterLink href="/programs?platform=standoff365" platform="standoff365">Standoff 365</FooterLink>
              </FooterCol>

              <FooterCol title="Build">
                <FooterLink href="/how-it-works">How it works</FooterLink>
                <FooterLink href="/mcp">MCP server (beta)</FooterLink>
                <FooterLink href="https://github.com/Varun2024/Bounty-index" external>Source code</FooterLink>
                <FooterLink href="https://github.com/arkadiyt/bounty-targets-data" external>Data source</FooterLink>
                <FooterLink href="/whats-new.xml" external>Changelog RSS</FooterLink>
                <FooterLink href="/reward-changes.xml" external>Reward RSS</FooterLink>
                <FooterLink href="/feed.xml" external>New-programs RSS</FooterLink>
              </FooterCol>
            </div>

            <div className="mt-16 pt-6 border-t border-neutral-900 flex flex-wrap items-center justify-between gap-x-3 gap-y-4 mono text-xs text-neutral-400">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/60" />
                <span className="text-neutral-400">© 2026 bounty.index</span>
                <span className="text-neutral-800">·</span>
                <a href="/privacy" className="hover:text-emerald-400 transition">Privacy</a>
                <span className="text-neutral-800">·</span>
                <a href="/terms" className="hover:text-emerald-400 transition">Terms</a>
                <span className="text-neutral-800">·</span>
                <span>not affiliated with any platform</span>
                <span className="text-neutral-800">·</span>
                <span>MIT licensed</span>
              </div>
              <div className="inline-flex items-center gap-2 text-neutral-400">
                built by
                <a
                  href="https://varuncodes.tech/"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-emerald-300 hover:text-emerald-200 transition focus-ring rounded underline decoration-emerald-400/30 underline-offset-4 hover:decoration-emerald-300/60"
                >
                  Varun
                </a>
                <span className="text-neutral-700">·</span>
                <a
                  href="https://x.com/TheV_Stack"
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label="Varun on X"
                  className="text-neutral-200 hover:text-emerald-400 transition focus-ring rounded"
                >
                  X
                </a>
                <span className="text-neutral-700">·</span>
                <a
                  href="https://github.com/Varun2024"
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label="Varun on GitHub"
                  className="text-neutral-200 hover:text-emerald-400 transition focus-ring rounded"
                >
                  GitHub
                </a>
              </div>
            </div>
          </div>
        </footer>
        </SessionProvider>
      </body>
    </html>
  );
}
