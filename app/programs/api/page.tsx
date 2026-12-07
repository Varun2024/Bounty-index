import type { Metadata } from 'next';
import { PresetView } from '../_preset-view';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'API Bug Bounty Programs · bounty.index',
  description:
    'Public bug bounty programs that accept API testing (REST, GraphQL, gRPC) in scope, ranked by max payout. Updated daily, no signup.',
  alternates: { canonical: '/programs/api' },
  openGraph: {
    title: 'API Bug Bounty Programs · bounty.index',
    description: 'Programs with APIs in scope, ranked by max payout.',
    type: 'website',
  },
};

export default function ApiPresetPage() {
  return (
    <PresetView
      h1="API Bug Bounty Programs"
      answer={(n) =>
        `${n.toLocaleString()} public bug bounty programs accept API testing in scope, aggregated across every major platform and ranked here by maximum payout.`
      }
      intro="Programs that list APIs and API endpoints as in-scope targets. Ranked by max payout; filter further by platform or safe-harbor status."
      filters={{ assetType: ['api'], sort: 'reward' }}
      fullFilterHref="/programs?assetType=api&sort=reward"
      faq={(n) => [
        {
          question: 'What is an API bug bounty program?',
          answer:
            'A program that lists APIs (REST, GraphQL, gRPC, and similar endpoints) as in-scope targets for security testing, paying rewards for valid vulnerabilities found in them.',
        },
        {
          question: 'How many bug bounty programs include APIs in scope?',
          answer: `bounty.index tracks ${n.toLocaleString()} public programs with API targets in scope across every major platform, updated daily.`,
        },
      ]}
    />
  );
}
