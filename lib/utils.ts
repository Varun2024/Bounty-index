// Minimal `cn` for className composition. The site deliberately avoids the clsx + tailwind-merge
// pair (see chart-kit.tsx), and our call sites only ever pass plain strings, so a filtered join is
// enough. If a future component needs conflict-resolution merging, swap this for tailwind-merge then.
export function cn(...inputs: Array<string | false | null | undefined>): string {
  return inputs.filter(Boolean).join(' ');
}
