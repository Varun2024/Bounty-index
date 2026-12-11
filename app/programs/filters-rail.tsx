'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';
import type { ProgramFilters } from '@/lib/db/queries';
import { FilterIcon } from '@/app/_ui/icons';
import { PLATFORM_META } from '@/lib/format';
import { SavedFiltersSection } from './saved-filters-section';

interface FiltersRailProps {
  platforms: string[];
  assetTypes: string[];
  filters: ProgramFilters;
}

// The rail is organized by how each control BEHAVES, not one flat stack of identical chips:
// multi-select stays chips, single-select scales become a segmented track, booleans become
// switches, and ordering gets its own list. The shape tells you how the control works before
// you read it, which is the whole point of the redesign. Three zones (find / narrow / order)
// are divided so the rail reads as parts, not a scroll.
export function FiltersRail({ platforms, assetTypes, filters }: FiltersRailProps) {
  const router = useRouter();
  const sp = useSearchParams();

  const update = useCallback(
    (patch: Record<string, string | string[] | null>) => {
      const next = new URLSearchParams(sp?.toString() ?? '');
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === '' || (Array.isArray(v) && v.length === 0)) next.delete(k);
        else next.set(k, Array.isArray(v) ? v.join(',') : v);
      }
      next.delete('page');
      router.push(`/programs?${next.toString()}`);
    },
    [router, sp],
  );

  const togglePlatform = (p: string) => {
    const current = new Set(filters.platform ?? []);
    if (current.has(p)) current.delete(p);
    else current.add(p);
    update({ platform: [...current] });
  };

  const toggleAsset = (a: string) => {
    const current = new Set(filters.assetType ?? []);
    if (current.has(a)) current.delete(a);
    else current.add(a);
    update({ assetType: [...current] });
  };

  const activeCount =
    (filters.q ? 1 : 0) +
    (filters.platform?.length ?? 0) +
    (filters.assetType?.length ?? 0) +
    (filters.programType && filters.programType !== 'all' ? 1 : 0) +
    (filters.minReward ? 1 : 0) +
    (filters.safeHarbor ? 1 : 0) +
    (filters.hasDisclosed ? 1 : 0);

  // Not sticky: the rail has more filter groups than fit one viewport, so pinning it would either
  // cut off the bottom groups or need an internal scrollbar. Flowing with the page keeps every
  // control reachable and leaves no overflow scrollbar on the rail.
  return (
    <aside className="self-start text-sm">
      {/* Hidden inside the mobile bottom sheet, which supplies its own Filters/count/clear-all
          header (filter-drawer.tsx); shown only on md+ where the rail renders inline. */}
      <div className="hidden md:flex items-center justify-between pb-3 border-b border-neutral-900">
        <span className="flex items-center gap-2 mono text-[11px] uppercase tracking-widest text-neutral-400">
          <FilterIcon size={12} />
          Filters
          {activeCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-400/15 text-emerald-300 tabular-nums text-[10px]">
              {activeCount}
            </span>
          )}
        </span>
        {activeCount > 0 && (
          <Link
            href="/programs"
            className="focus-ring rounded mono text-[11px] uppercase tracking-widest text-neutral-400 hover:text-amber-300 transition"
          >
            clear all
          </Link>
        )}
      </div>

      {/* Zone 1 — saved sets. Text search lives in the command palette (press / or ⌘K),
          which filters by the same ?q=, so the rail doesn't duplicate it. */}
      <div className="mt-5 space-y-2">
        <SavedFiltersSection />
        <AlertOnFilterLink filters={filters} />
      </div>

      {/* Zone 2 — narrow: multi-select (chips), single-select scales (segmented), signals (switches). */}
      <div className="mt-6 pt-5 border-t border-neutral-900 space-y-5">
        <FilterGroup label="Platform">
          <div className="flex flex-wrap gap-1.5">
            {platforms.map((p) => (
              <Chip key={p} active={filters.platform?.includes(p) ?? false} onClick={() => togglePlatform(p)}>
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${PLATFORM_META[p]?.dot ?? 'bg-neutral-500'}`} />
                {p}
              </Chip>
            ))}
          </div>
        </FilterGroup>

        <FilterGroup label="Asset type">
          <div className="flex flex-wrap gap-1.5">
            {assetTypes.map((a) => (
              <Chip key={a} active={filters.assetType?.includes(a) ?? false} onClick={() => toggleAsset(a)}>
                {a.replace(/_/g, ' ')}
              </Chip>
            ))}
          </div>
        </FilterGroup>

        <FilterGroup label="Min reward">
          <Segmented
            value={filters.minReward ?? 0}
            options={[
              { value: 0, label: 'any' },
              { value: 500, label: '$500' },
              { value: 1000, label: '$1k' },
              { value: 5000, label: '$5k' },
              { value: 10000, label: '$10k' },
            ]}
            onChange={(v) => update({ minReward: v === 0 ? null : String(v) })}
          />
        </FilterGroup>

        <FilterGroup label="Program">
          <Segmented
            value={filters.programType ?? 'all'}
            options={[
              { value: 'all', label: 'all' },
              { value: 'bounty', label: 'bounty' },
              { value: 'vdp', label: 'vdp' },
            ]}
            onChange={(v) => update({ programType: String(v) })}
          />
        </FilterGroup>

        <FilterGroup label="Signals" hint="only programs that carry these">
          <div className="space-y-1.5">
            <ToggleRow
              label="Safe harbor"
              desc="published clause"
              on={filters.safeHarbor ?? false}
              onToggle={() => update({ safeHarbor: filters.safeHarbor ? null : '1' })}
              title="Programs with a published safe-harbor clause. Coverage note: Bugcrowd only; other platforms don't publish this structurally yet."
            />
            <ToggleRow
              label="Disclosed payouts"
              desc="8+ real payouts"
              on={filters.hasDisclosed ?? false}
              onToggle={() => update({ hasDisclosed: filters.hasDisclosed ? null : '1' })}
              title="Programs with enough disclosed payouts (8+) to show a real typical figure: the actual-paid data the upstream list can't have."
            />
          </div>
        </FilterGroup>
      </div>

      {/* Zone 3 — order: a distinct concern from narrowing, so it gets its own divided zone and a
          vertical list (ordering is single-select with multi-word labels that wrap badly as chips). */}
      <div className="mt-6 pt-5 border-t border-neutral-900">
        <FilterGroup
          label="Sort by"
          hint={filters.sort === 'disclosed' ? 'what programs actually paid, not the ceiling' : undefined}
        >
          <SortList
            value={filters.sort ?? 'opportunity'}
            options={[
              ['opportunity', 'hunt score'],
              ['disclosed', 'real payout'],
              ['reward', 'stated reward'],
              ['newest', 'newest'],
              ['name', 'name'],
            ]}
            onChange={(s) => update({ sort: s })}
          />
        </FilterGroup>
      </div>
    </aside>
  );
}

// Turn the current filter into a Discord filter subscription. Only offered when the filter carries
// a sub-relevant constraint (platform / asset type / min reward / safe harbor) — the dimensions a
// filter-sub predicate supports. Carries them to /settings/discord, which prefills the create form.
function AlertOnFilterLink({ filters }: { filters: ProgramFilters }) {
  const hasConstraint =
    (filters.platform?.length ?? 0) > 0 ||
    (filters.assetType?.length ?? 0) > 0 ||
    Boolean(filters.minReward) ||
    Boolean(filters.safeHarbor);
  if (!hasConstraint) return null;

  const p = new URLSearchParams();
  if (filters.platform?.length) p.set('platform', filters.platform.join(','));
  if (filters.assetType?.length) p.set('assetType', filters.assetType.join(','));
  if (filters.minReward) p.set('minReward', String(filters.minReward));
  if (filters.safeHarbor) p.set('safeHarbor', '1');

  return (
    <Link
      href={`/settings/discord?${p.toString()}#filter-subs`}
      className="focus-ring mono text-[11px] w-full px-2 py-1.5 border border-dashed border-neutral-800 text-neutral-400 hover:text-emerald-300 hover:border-emerald-400/40 rounded transition flex items-center justify-center gap-1.5"
    >
      🔔 alert me on this filter →
    </Link>
  );
}

interface FilterGroupProps {
  label: string;
  hint?: string;
  children: React.ReactNode;
}

function FilterGroup({ label, hint, children }: FilterGroupProps) {
  return (
    <div>
      <p className="mono text-[11px] uppercase tracking-widest text-neutral-400 mb-2">{label}</p>
      {children}
      {hint && <p className="mono text-[11px] text-neutral-400 mt-1.5">{hint}</p>}
    </div>
  );
}

interface ChipProps {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  title?: string;
}

// Multi-select pill. Several can be on at once, so it keeps the chip shape.
function Chip({ active, onClick, children, title }: ChipProps) {
  return (
    <button
      onClick={onClick}
      title={title}
      aria-pressed={active}
      className={`chip-pop focus-ring mono text-[11px] inline-flex items-center gap-1.5 px-2 py-1 rounded border ${
        active
          ? 'border-emerald-400/60 bg-emerald-400/10 text-emerald-300'
          : 'border-neutral-800 text-neutral-400 hover:border-neutral-600 hover:text-neutral-200'
      }`}
    >
      {children}
    </button>
  );
}

interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
}
interface SegmentedProps<T extends string | number> {
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
}

// Single-select scale as a connected track: exactly one segment is on, which reads as "pick one"
// rather than the "toggle many" that chips imply. Inset segments (track padding) keep each button's
// focus ring visible instead of clipping it on a rounded, overflow-hidden container.
function Segmented<T extends string | number>({ value, options, onChange }: SegmentedProps<T>) {
  return (
    <div className="flex w-full gap-0.5 rounded-md border border-neutral-800 bg-neutral-900/40 p-0.5">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            onClick={() => onChange(o.value)}
            aria-pressed={active}
            className={`focus-ring flex-1 min-w-0 mono text-[11px] px-1.5 py-1 rounded transition ${
              active
                ? 'bg-emerald-400/12 text-emerald-300'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800/60'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  desc: string;
  on: boolean;
  onToggle: () => void;
  title?: string;
}

// Boolean filter as a real switch, so its on/off nature is obvious and it does not look like one
// more multi-select chip. role=switch + aria-checked make the state audible to assistive tech.
function ToggleRow({ label, desc, on, onToggle, title }: ToggleRowProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      title={title}
      className={`focus-ring w-full flex items-center justify-between gap-3 rounded-md border px-2.5 py-2 text-left transition ${
        on ? 'border-emerald-400/40 bg-emerald-400/[0.06]' : 'border-neutral-800 hover:border-neutral-700'
      }`}
    >
      <span className="min-w-0">
        <span className={`block text-xs truncate ${on ? 'text-emerald-300' : 'text-neutral-200'}`}>{label}</span>
        <span className="block mono text-[10px] text-neutral-400 truncate">{desc}</span>
      </span>
      <span
        aria-hidden
        className={`relative shrink-0 w-7 h-4 rounded-full transition-colors ${on ? 'bg-emerald-400/80' : 'bg-neutral-700'}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-neutral-100 transition-transform ${on ? 'translate-x-3' : ''}`}
        />
      </span>
    </button>
  );
}

interface SortListProps {
  value: string;
  options: readonly (readonly [string, string])[];
  onChange: (value: ProgramFilters['sort'] & string) => void;
}

// Ordering is single-select with multi-word labels. A vertical list keeps the labels on one line
// each (chips wrapped them) and the emerald edge marks the one active sort, a real state, not decor.
function SortList({ value, options, onChange }: SortListProps) {
  return (
    <div className="space-y-0.5">
      {options.map(([s, label]) => {
        const active = value === s;
        return (
          <button
            key={s}
            onClick={() => onChange(s as ProgramFilters['sort'] & string)}
            aria-pressed={active}
            className={`focus-ring w-full flex items-center gap-2 rounded-md px-2 py-1.5 mono text-[11px] text-left transition ${
              active ? 'bg-emerald-400/10 text-emerald-300' : 'text-neutral-400 hover:text-neutral-200 hover:bg-neutral-900'
            }`}
          >
            <span className={`w-1 h-3.5 rounded-full shrink-0 ${active ? 'bg-emerald-400' : 'bg-transparent'}`} />
            {label}
          </button>
        );
      })}
    </div>
  );
}
