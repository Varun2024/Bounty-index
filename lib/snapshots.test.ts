import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diffSnapshots, isEmptyDiff, programSignals } from './snapshots';
import type { SnapshotPayloadShape } from './db/queries';

// diffSnapshots is the one change-signal path (whats-new / reward-changes / watchlist all route
// through it), and programSignals derives the upstream-can't moat facts. A silent break here
// shows wrong or missing change history, which is the product. These lock current behavior.

function payload(over: Partial<SnapshotPayloadShape> = {}): SnapshotPayloadShape {
  return {
    name: 'x', url: 'x', handle: null, programType: 'vdp', offersBounty: false, offersSwag: false,
    managed: false, minBounty: null, maxBounty: null, currency: 'USD',
    submissionState: 'open', safeHarbor: null, scopeCount: 0, inScopeCount: 0, scopeIdentifiers: [],
    ...over,
  };
}

test('diffSnapshots returns null when either side is missing', () => {
  assert.equal(diffSnapshots(null, payload()), null);
  assert.equal(diffSnapshots(payload(), null), null);
  assert.equal(diffSnapshots(null, null), null);
});

test('diffSnapshots reports added and removed scope identifiers', () => {
  const d = diffSnapshots(
    payload({ scopeIdentifiers: ['a', 'b'] }),
    payload({ scopeIdentifiers: ['b', 'c', 'd'] }),
  )!;
  assert.deepEqual(d.added, ['c', 'd']);
  assert.deepEqual(d.removed, ['a']);
});

test('diffSnapshots only emits a delta when a field actually changed', () => {
  const same = diffSnapshots(payload({ maxBounty: 5000 }), payload({ maxBounty: 5000 }))!;
  assert.equal(same.rewardDelta, null);
  const changed = diffSnapshots(payload({ maxBounty: 5000 }), payload({ maxBounty: 10000 }))!;
  assert.deepEqual(changed.rewardDelta, { from: 5000, to: 10000 });
});

test('diffSnapshots captures VDP→paid transition, status and safe-harbor changes', () => {
  const d = diffSnapshots(
    payload({ offersBounty: false, submissionState: 'open', safeHarbor: null }),
    payload({ offersBounty: true, submissionState: 'paused', safeHarbor: 'full' }),
  )!;
  assert.deepEqual(d.bountyTransition, { from: false, to: true });
  assert.deepEqual(d.statusChange, { from: 'open', to: 'paused' });
  assert.deepEqual(d.safeHarborChanged, { from: null, to: 'full' });
});

test('isEmptyDiff: true for null and for identical snapshots, false when anything moved', () => {
  assert.equal(isEmptyDiff(null), true);
  assert.equal(isEmptyDiff(diffSnapshots(payload(), payload())), true);
  assert.equal(isEmptyDiff(diffSnapshots(payload(), payload({ scopeIdentifiers: ['a'] }))), false);
});

// --- programSignals: the derived moat facts over a window ---

const NOW = new Date('2026-06-01T00:00:00Z');
const at = (daysAgo: number) => new Date(NOW.getTime() - daysAgo * 86_400_000);

test('programSignals returns an empty baseline with fewer than two snapshots', () => {
  const s = programSignals([{ capturedAt: at(10), payload: payload() }], 90, NOW);
  assert.equal(s.hasBaseline, false);
  assert.equal(s.changeEvents, 0);
  assert.equal(s.rewardRaises, 0);
  assert.equal(s.wentPaidAt, null);
  assert.equal(s.scopeGrowthFactor, null);
});

test('programSignals counts raises, paid transition, scope growth and change events', () => {
  const snaps = [
    { capturedAt: at(120), payload: payload({ inScopeCount: 2, scopeIdentifiers: ['a', 'b'] }) },
    { capturedAt: at(60), payload: payload({ inScopeCount: 4, scopeIdentifiers: ['a', 'b', 'c', 'd'], offersBounty: true, programType: 'bounty', maxBounty: 5000 }) },
    { capturedAt: at(20), payload: payload({ inScopeCount: 6, scopeIdentifiers: ['a', 'b', 'c', 'd', 'e', 'f'], offersBounty: true, programType: 'bounty', maxBounty: 10000 }) },
  ];
  const s = programSignals(snaps, 90, NOW);
  assert.equal(s.changeEvents, 2);
  assert.equal(s.rewardRaises, 2); // null→5000 and 5000→10000 both count as raises
  assert.notEqual(s.wentPaidAt, null); // VDP→paid happened
  assert.equal(s.scopeAdded, 4); // c,d then e,f
  assert.equal(s.scopeRemoved, 0);
  assert.ok((s.scopeGrowthFactor ?? 0) > 1); // 6/2 = 3
});

test('programSignals does not count a reward DROP as a raise', () => {
  const snaps = [
    { capturedAt: at(60), payload: payload({ offersBounty: true, maxBounty: 10000 }) },
    { capturedAt: at(20), payload: payload({ offersBounty: true, maxBounty: 5000 }) },
  ];
  const s = programSignals(snaps, 90, NOW);
  assert.equal(s.rewardRaises, 0);
  assert.equal(s.changeEvents, 1); // the drop is still a change event
});
