'use client';

import { useRouter } from 'next/navigation';
import { useWatchlist } from '@/lib/watchlist';
import { toast } from './toast';

interface WatchButtonProps {
  programId: number;
}

// Compact icon-only star for dense table rows, so a hunter can save straight from the index
// without opening each program. Same store as WatchButton; the save toast surfaces the alert
// step (the return loop: save -> get told what changed) inline.
export function WatchStar({ programId }: WatchButtonProps) {
  const { ids, hydrated, toggle } = useWatchlist();
  const router = useRouter();
  const active = ids.includes(programId);

  return (
    <button
      type="button"
      onClick={(e) => {
        // Sits beside the row's name link; keep a click on the star from navigating the row.
        e.preventDefault();
        e.stopPropagation();
        toggle(programId);
        if (active) toast('Removed from watchlist');
        else
          toast.success('Watching · daily change snapshots on', {
            action: {
              label: 'get alerts',
              onClick: () => {
                router.push(`/settings/discord?program=${programId}`);
              },
            },
          });
      }}
      disabled={!hydrated}
      aria-pressed={active}
      aria-label={active ? 'Stop watching this program' : 'Watch this program'}
      title={active ? 'Watching — daily change snapshots on' : 'Watch: daily snapshots, we tell you what changed'}
      className={`focus-ring shrink-0 w-8 h-8 inline-flex items-center justify-center rounded-md border text-sm leading-none transition ${
        active
          ? 'border-amber-400/50 bg-amber-400/[0.10] text-amber-300 hover:bg-amber-400/[0.16]'
          : 'border-transparent text-neutral-600 hover:text-amber-300 hover:border-neutral-700 hover:bg-neutral-800/60 disabled:opacity-40'
      }`}
    >
      <span aria-hidden>{active ? '★' : '☆'}</span>
    </button>
  );
}

export function WatchButton({ programId }: WatchButtonProps) {
  const { ids, hydrated, toggle } = useWatchlist();
  const active = ids.includes(programId);

  return (
    <button
      onClick={() => {
        toggle(programId);
        if (active) toast('Removed from watchlist');
        else toast.success('Watching · daily change snapshots on');
      }}
      disabled={!hydrated}
      title={active ? 'Stop watching, you can always come back' : 'Watch: we snapshot daily and tell you what changed. No email, promise.'}
      aria-pressed={active}
      className={`focus-ring mono text-xs px-3 py-2.5 rounded-md border transition inline-flex items-center gap-2 ${
        active
          ? 'border-amber-400/50 bg-amber-400/[0.10] text-amber-300 hover:bg-amber-400/[0.16]'
          : 'border-neutral-700 bg-neutral-900 text-neutral-200 hover:border-emerald-400/60 hover:text-emerald-300 hover:bg-neutral-800 disabled:opacity-40'
      }`}
    >
      <span aria-hidden>{active ? '★' : '☆'}</span>
      {active ? 'watching' : 'watch'}
    </button>
  );
}
