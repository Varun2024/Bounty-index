const REPO_URL = 'https://github.com/Varun2024/Bounty-index';

function formatStars(n: number): string {
  if (n < 1000) return String(n);
  const k = n / 1000;
  // one decimal under 10k (1.2k), whole thousands above (12k)
  return k < 10 ? `${k.toFixed(1)}k` : `${Math.round(k)}k`;
}

// Server component: count is fetched in the layout and passed in. null = fetch failed
// or rate-limited, so we show the button without a number rather than a broken one.
export function GithubStar({ count }: { count: number | null }): React.JSX.Element {
  const label =
    count !== null
      ? `Star bounty.index on GitHub (${count.toLocaleString()} stars)`
      : 'Star bounty.index on GitHub';
  return (
    <a
      href={REPO_URL}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={label}
      title={label}
      className="focus-ring inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-neutral-800 bg-neutral-950/60 text-neutral-400 hover:text-emerald-300 hover:border-neutral-600 transition"
    >
      <GithubMark />
      <span className="hidden sm:inline text-sm leading-none">Star</span>
      {count !== null && (
        <span className="mono text-xs tabular-nums leading-none text-neutral-300">{formatStars(count)}</span>
      )}
    </a>
  );
}

function GithubMark(): React.JSX.Element {
  return (
    <svg aria-hidden viewBox="0 0 16 16" width="15" height="15" fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}
