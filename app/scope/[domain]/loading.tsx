import { FuzzSvg } from '@/app/_ui/fuzz-svg';

// Shown while the scope lookup runs: Fuzz is on the scent.
export default function Loading() {
  return (
    <div className="max-w-[1440px] mx-auto px-6 py-24 text-center">
      <FuzzSvg mood="sniff" sizeClass="w-36 h-36" label="Fuzz, on the scent" />
      <p className="mono text-[11px] uppercase tracking-widest text-neutral-400 mt-4">{'on the scent…'}</p>
      <p className="text-sm text-neutral-400 mt-2">Fuzz is checking every program&rsquo;s scope.</p>
    </div>
  );
}
