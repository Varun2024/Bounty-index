import type { ProgramSnapshot, SnapshotPayloadShape } from '@/lib/db/queries';
import { diffSnapshots, isEmptyDiff } from '@/lib/snapshots';
import { formatBounty, relativeTime } from '@/lib/format';
import { SectionHeading } from '@/app/_ui/section-heading';
import { LifecycleChart, type EventKind } from './lifecycle-chart';

interface ProgramTimelineProps {
  snapshots: ProgramSnapshot[];
  currency: string;
}

const DAY_MS = 24 * 3600 * 1000;

// Classify each snapshot against its predecessor, so the client chart only renders. Kept here next to
// the other diff-driven logic (the chart is a 'use client' module and must not pull the diff code).
function classifyEvent(i: number, snapshots: ProgramSnapshot[]): EventKind {
  if (i === 0) return 'first';
  const diff = diffSnapshots(snapshots[i - 1].payload, snapshots[i].payload);
  if (!diff) return 'quiet';
  const added = diff.added.length > 0;
  const removed = diff.removed.length > 0;
  if (added && removed) return 'both';
  if (added) return 'add';
  if (removed) return 'remove';
  if (diff.rewardDelta) return 'reward';
  return 'quiet';
}

function buildLifecycle(snapshots: ProgramSnapshot[]) {
  const firstMs = snapshots[0].capturedAt.getTime();
  const lastMs = snapshots[snapshots.length - 1].capturedAt.getTime();
  const peak = Math.max(...snapshots.map((s) => s.payload.inScopeCount), 1);
  const yTop = Math.ceil(peak * 1.15);
  const durationDays = Math.max(1, Math.round((lastMs - firstMs) / DAY_MS));
  const points = snapshots.map((s, i) => ({
    date: s.capturedAt.toISOString().slice(0, 10),
    count: s.payload.inScopeCount,
    kind: classifyEvent(i, snapshots),
  }));
  return { points, durationDays, peak, yTop };
}

export function ProgramTimeline({ snapshots, currency }: ProgramTimelineProps) {
  if (snapshots.length === 0) return null;

  // Walk chronologically; each snapshot's entry describes the diff from its predecessor.
  // The first snapshot is always "first indexed" — no diff.
  const entries = snapshots.map((snap, i) => ({
    capturedAt: snap.capturedAt,
    diff: i === 0 ? null : diffSnapshots(snapshots[i - 1].payload, snap.payload),
    isFirst: i === 0,
    payload: snap.payload,
  }));

  // Show newest first.
  const reversed = [...entries].reverse();

  const meaningfulChanges = reversed.filter((e) => e.isFirst || !isEmptyDiff(e.diff));

  return (
    <section className="mt-10 reveal reveal-delay-2">
      <SectionHeading title="Change history" variant="prominent" className="mb-4">
        <span className="mono text-[11px] uppercase tracking-widest text-neutral-400 tabular-nums">
          {meaningfulChanges.length} event{meaningfulChanges.length === 1 ? '' : 's'}
        </span>
      </SectionHeading>
      {snapshots.length >= 2 && <LifecycleChart {...buildLifecycle(snapshots)} />}
      <ol className="border border-neutral-900 rounded-lg overflow-hidden bg-neutral-950/40">
        {meaningfulChanges.map((e, i) => (
          <li key={e.capturedAt.toISOString()} className={i === meaningfulChanges.length - 1 ? '' : 'border-b border-neutral-900'}>
            <TimelineEntry entry={e} currency={currency} />
          </li>
        ))}
      </ol>
      {snapshots.length === 1 && (
        <p className="mono text-[11px] text-neutral-400 mt-3">
          only one snapshot on record, changes appear from the next ingest onward
        </p>
      )}
    </section>
  );
}

interface TimelineEntryProps {
  entry: {
    capturedAt: Date;
    diff: ReturnType<typeof diffSnapshots>;
    isFirst: boolean;
    payload: SnapshotPayloadShape;
  };
  currency: string;
}

function TimelineEntry({ entry, currency }: TimelineEntryProps) {
  const dateLabel = entry.capturedAt.toISOString().slice(0, 10);
  const rel = relativeTime(entry.capturedAt);

  if (entry.isFirst) {
    return (
      <div className="flex items-start gap-4 px-4 py-3">
        <span className="mono text-[11px] uppercase tracking-widest text-neutral-400 tabular-nums shrink-0 w-24 mt-0.5">
          {dateLabel}
        </span>
        <div className="flex-1">
          <p className="mono text-xs text-neutral-300">first indexed</p>
          <p className="mono text-[11px] text-neutral-400 mt-0.5">{rel} · {entry.payload.inScopeCount} in-scope assets</p>
        </div>
      </div>
    );
  }

  const diff = entry.diff;
  if (!diff) return null;

  return (
    <div className="flex items-start gap-4 px-4 py-3">
      <span className="mono text-[11px] uppercase tracking-widest text-neutral-400 tabular-nums shrink-0 w-24 mt-0.5">
        {dateLabel}
      </span>
      <div className="flex-1 space-y-1">
        {diff.rewardDelta !== null && (
          <p className="mono text-xs">
            <span className="text-neutral-400">reward: </span>
            <span className="text-neutral-400 line-through">{formatBounty(diff.rewardDelta.from, currency)}</span>
            <span className="text-neutral-700"> → </span>
            <span className="text-emerald-300">{formatBounty(diff.rewardDelta.to, currency)}</span>
          </p>
        )}
        {diff.safeHarborChanged && (
          <p className="mono text-xs">
            <span className="text-neutral-400">safe harbor: </span>
            <span className="text-neutral-400 line-through">{diff.safeHarborChanged.from ?? 'unknown'}</span>
            <span className="text-neutral-700"> → </span>
            <span className="text-emerald-300">{diff.safeHarborChanged.to ?? 'unknown'}</span>
          </p>
        )}
        {diff.bountyTransition && (
          <p className="mono text-xs">
            {diff.bountyTransition.to ? (
              <span className="text-emerald-300">VDP → now pays cash</span>
            ) : (
              <span className="text-red-400">dropped cash bounty → VDP</span>
            )}
          </p>
        )}
        {diff.statusChange && (
          <p className="mono text-xs">
            <span className="text-neutral-400">status: </span>
            <span className="text-neutral-400 line-through">{diff.statusChange.from ?? 'unknown'}</span>
            <span className="text-neutral-700"> → </span>
            <span className="text-neutral-200">{diff.statusChange.to ?? 'unknown'}</span>
          </p>
        )}
        {diff.added.length > 0 && (
          <p className="mono text-xs">
            <span className="text-emerald-400">+ added </span>
            <span className="text-neutral-400">{diff.added.length} scope{diff.added.length === 1 ? '' : 's'}</span>
            {diff.added.length <= 3 && (
              <span className="text-neutral-400"> · {diff.added.join(', ')}</span>
            )}
          </p>
        )}
        {diff.removed.length > 0 && (
          <p className="mono text-xs">
            <span className="text-red-400">− removed </span>
            <span className="text-neutral-400">{diff.removed.length} scope{diff.removed.length === 1 ? '' : 's'}</span>
            {diff.removed.length <= 3 && (
              <span className="text-neutral-400"> · {diff.removed.join(', ')}</span>
            )}
          </p>
        )}
        <p className="mono text-[11px] text-neutral-400">{rel}</p>
      </div>
    </div>
  );
}
