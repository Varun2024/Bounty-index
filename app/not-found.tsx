import Link from 'next/link';
import Image from 'next/image';

export const metadata = {
  title: '404 · Bounty Index',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="max-w-[720px] mx-auto px-6 py-20 text-center">
      {/* The hunt scene (formerly the home hero): Fuzz tracking a trail that leads nowhere is exactly
          the right note for a dead route. Framed with a bottom fade into the page. */}
      <div className="relative mb-8 overflow-hidden rounded-2xl border border-neutral-900">
        <Image
          src="/fuzz-hero.webp"
          alt="Fuzz, bounty.index's scope hound, following a scent trail that leads nowhere"
          width={1600}
          height={1600}
          priority
          className="w-full h-[220px] md:h-[300px] object-cover object-right"
        />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-background to-transparent" />
      </div>
      <p className="mono text-[11px] uppercase tracking-widest text-neutral-400 mb-3">route not found</p>
      <h1 className="text-5xl font-semibold tracking-tight text-neutral-50">404</h1>
      <p className="mt-4 text-sm text-neutral-400 leading-relaxed">
        Fuzz sniffed around, and there&rsquo;s nothing at this route.
        <br />
        <span className="text-neutral-400">
          The bug is probably in the URL, not in scope. Let&rsquo;s get you back on track.
        </span>
      </p>
      <div className="mt-8 flex items-center justify-center gap-3">
        <Link
          href="/programs"
          className="mono text-sm px-4 py-2 cta rounded-md focus-ring inline-flex items-center gap-2"
        >
          /programs, always exists →
        </Link>
        <Link
          href="/"
          className="mono text-sm px-4 py-2 border border-neutral-800 rounded-md text-neutral-300 hover:border-neutral-600 hover:bg-neutral-900 transition focus-ring"
        >
          home
        </Link>
      </div>
    </div>
  );
}
