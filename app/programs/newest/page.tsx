import type { Metadata } from 'next';
import { PresetView } from '../_preset-view';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Newest Bug Bounty Programs · bounty.index',
  description:
    'The most recently launched public bug bounty programs, newest first, across every major platform. New programs are indexed within a day.',
  alternates: { canonical: '/programs/newest' },
  openGraph: {
    title: 'Newest Bug Bounty Programs · bounty.index',
    description: 'The most recently launched public bug bounty programs, newest first.',
    type: 'website',
  },
};

export default function NewestPresetPage() {
  return (
    <PresetView
      h1="Newest Bug Bounty Programs"
      answer={() =>
        'The most recently added public bug bounty programs, newest first, across every major platform. New programs are indexed within a day of appearing on a source platform.'
      }
      intro="Freshly launched and newly indexed programs, ordered by first-seen date. The fastest way to find bounties before they are crowded."
      filters={{ sort: 'newest' }}
      fullFilterHref="/programs?sort=newest"
      faq={() => [
        {
          question: 'How often are new bug bounty programs added?',
          answer:
            'bounty.index re-ingests every source platform daily, so newly launched programs appear here within about 24 hours of going live.',
        },
        {
          question: 'Why hunt newly launched bug bounty programs?',
          answer:
            'Newer programs tend to have less-tested attack surface and fewer competing researchers, which can mean easier first findings before the scope is picked over.',
        },
      ]}
    />
  );
}
