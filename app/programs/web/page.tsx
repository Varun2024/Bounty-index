import type { Metadata } from 'next';
import { PresetView } from '../_preset-view';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Web Application Bug Bounty Programs · bounty.index',
  description:
    'Public bug bounty programs with web applications and website URLs in scope, ranked by max payout. Updated daily, no signup.',
  alternates: { canonical: '/programs/web' },
  openGraph: {
    title: 'Web Application Bug Bounty Programs · bounty.index',
    description: 'Programs with web and URL targets in scope, ranked by max payout.',
    type: 'website',
  },
};

export default function WebPresetPage() {
  return (
    <PresetView
      h1="Web Application Bug Bounty Programs"
      answer={(n) =>
        `${n.toLocaleString()} public bug bounty programs list web applications and websites (URLs) in scope, ranked here by maximum payout.`
      }
      intro="Programs with web applications and website URLs as in-scope targets, the most common bug bounty surface. Ranked by max payout."
      filters={{ assetType: ['url'], sort: 'reward' }}
      fullFilterHref="/programs?assetType=url&sort=reward"
      faq={(n) => [
        {
          question: 'What counts as a web application target?',
          answer:
            'Any website, web app, or URL-based endpoint a program lists as in-scope, as opposed to a mobile app, API, source-code repository, or smart contract.',
        },
        {
          question: 'How many web application bug bounty programs are there?',
          answer: `bounty.index tracks ${n.toLocaleString()} public programs with web or URL targets in scope, updated daily.`,
        },
      ]}
    />
  );
}
