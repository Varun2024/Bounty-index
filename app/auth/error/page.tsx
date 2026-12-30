import Link from 'next/link';
import { FuzzSvg } from '@/app/_ui/fuzz-svg';

export const metadata = {
  title: 'Sign-in unavailable · Bounty Index',
  robots: { index: false, follow: false },
};

// NextAuth appends ?error=<code> on failure. Adapter errors during a Neon outage surface
// as 'Configuration' or 'OAuthCallback' — treat all of them as a database-paused state
// rather than showing the raw code. Everything read-only still works; only the write to
// the users/accounts tables on first sign-in fails.
const DB_OUTAGE_CODES = new Set([
  'Configuration',
  'OAuthCallback',
  'OAuthCreateAccount',
  'EmailCreateAccount',
  'Callback',
  'AdapterError',
]);

interface PageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function AuthErrorPage({ searchParams }: PageProps) {
  const { error } = await searchParams;
  const looksLikeOutage = !error || DB_OUTAGE_CODES.has(error);

  return (
    <div className="max-w-[620px] mx-auto px-6 py-20 text-center">
      {looksLikeOutage && (
        <div className="mb-6">
          <FuzzSvg mood="sleep" sizeClass="w-40 h-40" label="Fuzz the hound, napping while sign-in is paused" />
        </div>
      )}
      <p className="mono text-[11px] uppercase tracking-widest text-amber-400 mb-3">
        {looksLikeOutage ? 'sign-in paused' : 'sign-in failed'}
      </p>
      <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-neutral-50">
        {looksLikeOutage ? 'Sign-in is napping' : 'Sign-in failed'}
      </h1>

      {looksLikeOutage ? (
        <>
          <p className="mt-4 text-sm text-neutral-400 leading-relaxed">
            The accounts database is grumpy right now, so new sign-ins are paused. Existing sessions
            and everything read-only still work. Watchlists and Discord alerts resume once it&rsquo;s back.
          </p>
          <p className="mt-3 mono text-[11px] text-neutral-400">
            {'nothing you did is broken. this is on our end.'}
          </p>
        </>
      ) : (
        <>
          <p className="mt-4 text-sm text-neutral-400 leading-relaxed">
            The GitHub sign-in got interrupted. Try again, it usually works the second time.
          </p>
          <p className="mt-3 mono text-[11px] text-neutral-400">error code: {error}</p>
        </>
      )}

      <div className="mt-8 flex items-center justify-center gap-3">
        <Link
          href="/programs"
          className="mono text-sm px-4 py-2 cta rounded-md focus-ring inline-flex items-center gap-2"
        >
          browse programs anyway →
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
