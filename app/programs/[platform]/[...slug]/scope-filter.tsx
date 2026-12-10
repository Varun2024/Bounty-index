'use client';

import { useState } from 'react';
import { ScopeRow, type ScopeItem } from './scope-columns';

// Only worth a filter box once the list is too long to scan. Below this the grouped + collapsed
// view already fits on a screen or two.
const SCOPE_FILTER_MIN = 25;

interface ScopeFilterProps {
  items: ScopeItem[];
  // The server-rendered grouped in-scope column. Shown as-is while the query is empty, so the full
  // scope stays in the HTML for SEO and for no-JS visitors; the filter only augments it.
  children: React.ReactNode;
}

export function ScopeFilter({ items, children }: ScopeFilterProps) {
  const [query, setQuery] = useState('');

  // Below the threshold there's nothing to filter — render the server view untouched.
  if (items.length < SCOPE_FILTER_MIN) return <>{children}</>;

  const q = query.trim().toLowerCase();
  const matches = q
    ? items.filter((s) => s.identifier.toLowerCase().includes(q) || s.assetType.toLowerCase().includes(q))
    : [];

  return (
    <div>
      <div className="relative mb-3">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
          placeholder={`filter ${items.length} in-scope assets…`}
          aria-label="Filter in-scope assets"
          className="focus-ring w-full mono text-xs bg-neutral-950/60 border border-neutral-800 rounded-md pl-8 pr-8 py-2.5 text-neutral-200 placeholder:text-neutral-500 focus:border-emerald-400/50 transition"
        />
        <span aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 mono text-xs">/</span>
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear filter"
            className="focus-ring absolute right-2 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-emerald-300 transition mono text-sm px-1"
          >
            ×
          </button>
        )}
      </div>

      {q ? (
        <div>
          <p className="mono text-[11px] uppercase tracking-widest text-neutral-400 mb-2 tabular-nums">
            {matches.length} of {items.length} match
          </p>
          {matches.length === 0 ? (
            <p className="mono text-xs text-neutral-400 py-6">no in-scope asset matches &ldquo;{query.trim()}&rdquo;</p>
          ) : (
            <ul className="border border-neutral-900 rounded-lg overflow-hidden bg-neutral-950/40">
              {matches.map((s, i) => (
                <ScopeRow key={s.id} item={s} kind="in" showTypeTag isLast={i === matches.length - 1} />
              ))}
            </ul>
          )}
        </div>
      ) : (
        children
      )}
    </div>
  );
}
