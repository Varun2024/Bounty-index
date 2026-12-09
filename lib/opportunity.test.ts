import { test } from 'node:test';
import assert from 'node:assert/strict';
import { opportunityScore, WEIGHTS } from './opportunity';

// Characterization tests for the Hunt Score (internal key: opportunity). This formula sorts the
// whole index in prod and is published at /how-scored, so a silent drift is a moat regression.
// These lock the current JS behavior. NOTE: the SQL twin (opportunityScoreSql) must stay in
// lockstep but can't be exercised here without a live Postgres — that gap is covered by the
// shared constants (WEIGHTS / floors) only, not by an executable check.

const NOW = new Date('2026-01-01T00:00:00Z');
const daysBefore = (d: number) => new Date(NOW.getTime() - d * 86_400_000);

test('empty program scores 0 on every axis', () => {
  const b = opportunityScore({ maxBounty: null, offersBounty: false, lastUpdatedAt: null }, NOW);
  assert.deepEqual(b, { total: 0, payout: 0, bounty: 0, freshness: 0 });
});

test('a maxed program scores exactly 100 (weights sum to 100)', () => {
  const b = opportunityScore({ maxBounty: 250_000, offersBounty: true, lastUpdatedAt: NOW }, NOW);
  assert.equal(b.payout, WEIGHTS.payout);
  assert.equal(b.bounty, WEIGHTS.bounty);
  assert.equal(b.freshness, WEIGHTS.freshness);
  assert.equal(b.total, 100);
});

test('payout axis clamps above the ceiling', () => {
  const b = opportunityScore({ maxBounty: 1_000_000, offersBounty: true, lastUpdatedAt: NOW }, NOW);
  assert.equal(b.payout, WEIGHTS.payout); // still capped at full payout weight
});

test('payout floor ($500) earns ~0 payout but still gets bounty + freshness', () => {
  const b = opportunityScore({ maxBounty: 500, offersBounty: true, lastUpdatedAt: NOW }, NOW);
  assert.ok(b.payout < 1, `expected near-zero payout, got ${b.payout}`);
  assert.equal(b.total, WEIGHTS.bounty + WEIGHTS.freshness); // 45
});

test('zero or negative max bounty yields zero payout', () => {
  assert.equal(opportunityScore({ maxBounty: 0, offersBounty: true, lastUpdatedAt: NOW }, NOW).payout, 0);
  assert.equal(opportunityScore({ maxBounty: -100, offersBounty: true, lastUpdatedAt: NOW }, NOW).payout, 0);
});

test('a VDP (no cash bounty) gets zero bounty credit', () => {
  const b = opportunityScore({ maxBounty: 50_000, offersBounty: false, lastUpdatedAt: NOW }, NOW);
  assert.equal(b.bounty, 0);
  assert.ok(b.payout > 0);
});

test('freshness: full inside 30d, zero past 180d, linear halfway', () => {
  const at = (d: number) =>
    opportunityScore({ maxBounty: null, offersBounty: false, lastUpdatedAt: daysBefore(d) }, NOW).freshness;
  assert.equal(at(30), WEIGHTS.freshness); // full credit at the boundary
  assert.equal(at(180), 0); // zero at the boundary
  assert.equal(at(190), 0); // and beyond
  assert.equal(at(105), WEIGHTS.freshness / 2); // midpoint → half credit
});

test('freshness is 0 when lastUpdatedAt is missing or unparseable', () => {
  assert.equal(opportunityScore({ maxBounty: 5000, offersBounty: true, lastUpdatedAt: null }, NOW).freshness, 0);
  assert.equal(opportunityScore({ maxBounty: 5000, offersBounty: true, lastUpdatedAt: 'not-a-date' }, NOW).freshness, 0);
});

test('ISO-string lastUpdatedAt scores identically to a Date (cache round-trip safety)', () => {
  const iso = '2025-11-15T00:00:00.000Z';
  const asStr = opportunityScore({ maxBounty: 5000, offersBounty: true, lastUpdatedAt: iso }, NOW);
  const asDate = opportunityScore({ maxBounty: 5000, offersBounty: true, lastUpdatedAt: new Date(iso) }, NOW);
  assert.deepEqual(asStr, asDate);
});

test('total is always within [0,100] across a sweep', () => {
  for (const mb of [null, 0, 500, 5_000, 50_000, 250_000, 9_000_000]) {
    for (const ob of [true, false]) {
      for (const d of [0, 30, 105, 180, 365]) {
        const { total } = opportunityScore({ maxBounty: mb, offersBounty: ob, lastUpdatedAt: daysBefore(d) }, NOW);
        assert.ok(total >= 0 && total <= 100, `total ${total} out of range for mb=${mb} ob=${ob} d=${d}`);
      }
    }
  }
});
