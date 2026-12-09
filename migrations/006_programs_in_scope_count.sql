-- Denormalized in-scope asset count on programs.
--
-- Why: the Hunt score (opportunity) is the default sort and saturates at 100 for every mega-bounty
-- (they all max payout + bounty + freshness), so the top band is a flat tie. We break that tie by
-- surface area (most in-scope assets first) in the ORDER BY. Doing that with a correlated subquery
-- over `scopes` for all ~1.9k rows on the default sort is too costly, so the count is denormalized
-- here and kept fresh in lib/ingest/upsert-scopes.ts (the single scope-write path).
--
-- The published 0-100 formula and /how-scored are intentionally unchanged: this only orders ties.

ALTER TABLE programs ADD COLUMN IF NOT EXISTS in_scope_count integer NOT NULL DEFAULT 0;

-- Backfill existing rows from the live scopes table.
UPDATE programs p
SET in_scope_count = COALESCE(
  (SELECT count(*)::int FROM scopes s WHERE s.program_id = p.id AND s.in_scope = true),
  0
);
