'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

interface NavItem {
  href: string;
  label: string;
  desc: string;
  beta?: boolean;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

// Grouped so the ~10 features that used to live only in the footer get a persistent
// surface. The per-item desc is the point: a visitor learns what each feature does,
// not just that it exists. Routes are all real pages (R-24).
const GROUPS: NavGroup[] = [
  {
    id: 'discover',
    label: 'Discover',
    items: [
      { href: '/scope-lookup', label: 'Scope lookup', desc: 'Paste a domain, see which programs cover it' },
      { href: '/payouts', label: 'Real payouts', desc: 'What programs actually pay, from disclosed reports' },
      { href: '/feed', label: 'New programs', desc: 'Programs added in the last two weeks' },
      { href: '/whats-new', label: "What's new", desc: 'Scope and reward changes across every program' },
      { href: '/reward-changes', label: 'Reward changes', desc: 'Payouts going up and down over time' },
    ],
  },
  {
    id: 'track',
    label: 'Track',
    items: [
      { href: '/watchlist', label: 'Watchlist', desc: 'Pin programs and watch their scope move' },
      { href: '/compare', label: 'Compare', desc: 'Put up to three programs side by side' },
      { href: '/settings/discord', label: 'Discord alerts', desc: 'One webhook per program, no email needed' },
      { href: '/settings/mcp', label: 'MCP tokens', desc: 'Let your AI agent subscribe and act for you' },
    ],
  },
  {
    id: 'learn',
    label: 'Learn',
    items: [
      { href: '/how-scored', label: 'Hunt score', desc: 'How the 0 to 100 sort signal is built' },
      { href: '/how-it-works', label: 'How it works', desc: 'Where the data comes from, and how often' },
    ],
  },
];

function Caret({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 12 12"
      width="10"
      height="10"
      className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
    >
      <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function BetaTag() {
  return (
    <span className="mono text-[10px] uppercase tracking-widest px-1.5 py-0.5 rounded border border-emerald-400/40 bg-emerald-400/[0.08] text-emerald-300">
      beta
    </span>
  );
}

function ItemLink({ item, onNavigate }: { item: NavItem; onNavigate: () => void }) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className="group/item block rounded-md px-3 py-2.5 hover:bg-neutral-900 transition focus-ring"
    >
      <span className="flex items-center gap-2 text-sm text-neutral-200 group-hover/item:text-emerald-300 transition">
        {item.label}
        {item.beta && <BetaTag />}
      </span>
      <span className="block text-xs text-neutral-400 mt-0.5 leading-snug">{item.desc}</span>
    </Link>
  );
}

export function SiteNav() {
  const pathname = usePathname();
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  // Mobile groups are a single-open accordion so the panel stays scannable instead of
  // dumping all ~11 links at once.
  const [openMobileGroup, setOpenMobileGroup] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const closeMobile = () => {
    setMobileOpen(false);
    setOpenMobileGroup(null);
  };

  // Menus close via each item's onClick and via outside-click below; no route-change
  // effect needed (and setState-in-effect is a lint error).

  // Outside-click + Escape close.
  useEffect(() => {
    if (!openGroup && !mobileOpen) return;
    function onPointer(e: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenGroup(null);
        setMobileOpen(false);
        setOpenMobileGroup(null);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpenGroup(null);
        setMobileOpen(false);
        setOpenMobileGroup(null);
      }
    }
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [openGroup, mobileOpen]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/');
  const groupActive = (g: NavGroup) => g.items.some((i) => isActive(i.href));
  const programsActive = pathname === '/programs' || pathname.startsWith('/programs/');

  return (
    <div ref={containerRef} className="flex items-center">
      {/* Desktop: primary link + grouped dropdowns. Switches at lg, not md: the four nav
          groups + MCP pill + command palette + theme + user menu need ~820px to fit, so at
          md (768) the row overflowed the viewport by ~30px on portrait tablets. */}
      <nav className="hidden lg:flex items-center gap-0.5">
        <Link
          href="/programs"
          className={`px-3 py-1.5 rounded-md transition focus-ring text-sm whitespace-nowrap ${
            programsActive ? 'text-neutral-100' : 'text-neutral-400 hover:text-neutral-100 hover:bg-neutral-900'
          }`}
        >
          Programs
        </Link>

        {GROUPS.map((g) => {
          const open = openGroup === g.id;
          return (
            <div key={g.id} className="relative">
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={open}
                onClick={() => setOpenGroup(open ? null : g.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition focus-ring text-sm whitespace-nowrap ${
                  open || groupActive(g)
                    ? 'text-neutral-100 bg-neutral-900'
                    : 'text-neutral-400 hover:text-neutral-100 hover:bg-neutral-900'
                }`}
              >
                {g.label}
                <Caret open={open} />
              </button>
              {open && (
                <div className="absolute top-full left-0 mt-1.5 w-72 rounded-lg border border-neutral-800 bg-background p-1.5 shadow-[0_16px_50px_-12px_rgba(0,0,0,0.7)] z-30">
                  {g.items.map((item) => (
                    <ItemLink key={item.href} item={item} onNavigate={() => setOpenGroup(null)} />
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {/* MCP is a top-level link, not a dropdown item: it's the headline differentiator
            (free agent endpoint). Emerald pill so it stands out from the muted nav items. */}
        <Link
          href="/mcp"
          className={`ml-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border transition focus-ring text-sm font-medium whitespace-nowrap ${
            isActive('/mcp')
              ? 'text-emerald-200 border-emerald-400/60 bg-emerald-400/[0.14]'
              : 'text-emerald-300 border-emerald-400/30 bg-emerald-400/[0.06] hover:border-emerald-400/60 hover:bg-emerald-400/[0.12] hover:text-emerald-200'
          }`}
        >
          MCP
        </Link>
      </nav>

      {/* Mobile: hamburger toggles a full-width panel */}
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={mobileOpen}
        aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
        onClick={() => (mobileOpen ? closeMobile() : setMobileOpen(true))}
        className="lg:hidden inline-flex items-center justify-center w-10 h-10 -mr-1 rounded-md text-neutral-300 hover:text-neutral-100 hover:bg-neutral-900 transition focus-ring"
      >
        <svg aria-hidden viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          {mobileOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <><path d="M3 6h18" /><path d="M3 12h18" /><path d="M3 18h18" /></>}
        </svg>
      </button>

      {mobileOpen && (
        <div className="lg:hidden fixed left-0 right-0 top-14 z-30 max-h-[calc(100vh-3.5rem)] overflow-y-auto border-b border-neutral-900 bg-background px-3 py-3 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.8)]">
          <Link
            href="/programs"
            onClick={closeMobile}
            className={`block rounded-md px-3 py-3 text-sm font-medium transition focus-ring ${
              programsActive ? 'text-neutral-100 bg-neutral-900' : 'text-neutral-100 hover:bg-neutral-900'
            }`}
          >
            Programs
          </Link>

          {/* Single-open accordion: dividers + a caret per group so the panel reads as a short
              list of sections, not one long scroll of every link. */}
          <div className="mt-1.5 border-t border-neutral-900">
            {GROUPS.map((g) => {
              const open = openMobileGroup === g.id;
              return (
                <div key={g.id} className="border-b border-neutral-900">
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`mnav-${g.id}`}
                    onClick={() => setOpenMobileGroup(open ? null : g.id)}
                    className="w-full flex items-center justify-between px-3 py-3.5 rounded-md transition focus-ring hover:bg-neutral-900/60"
                  >
                    <span className={`text-sm ${groupActive(g) ? 'text-neutral-100' : 'text-neutral-200'}`}>{g.label}</span>
                    <span className="text-neutral-400">
                      <Caret open={open} />
                    </span>
                  </button>
                  {open && (
                    <div id={`mnav-${g.id}`} className="pb-2 pl-1.5">
                      {g.items.map((item) => (
                        <ItemLink key={item.href} item={item} onNavigate={closeMobile} />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <Link
            href="/mcp"
            onClick={closeMobile}
            className="mt-3 flex items-center justify-between rounded-md px-3 py-3 text-sm font-medium text-emerald-300 border border-emerald-400/30 bg-emerald-400/[0.06] hover:bg-emerald-400/[0.12] hover:text-emerald-200 transition focus-ring"
          >
            MCP server
            <span aria-hidden className="text-emerald-400/70">→</span>
          </Link>
        </div>
      )}
    </div>
  );
}
