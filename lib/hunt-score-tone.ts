// Tailwind text-color class for a hunt score, by band. One source of truth so the breakdown panel,
// the sticky nav chip and the hero card all read the same green at the same number. Kept in its own
// dependency-free module so client components can import it without pulling in the server-side
// opportunity scorer (drizzle, schema, its node-only self-check).
export function huntScoreTone(score: number): string {
  if (score >= 75) return 'text-emerald-300';
  if (score >= 50) return 'text-emerald-400/80';
  if (score >= 25) return 'text-neutral-200';
  return 'text-neutral-400';
}
