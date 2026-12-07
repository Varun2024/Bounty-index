import type { Metadata } from 'next';
import { PresetView } from '../_preset-view';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Source Code Bug Bounty Programs · bounty.index',
  description:
    'Public bug bounty programs with source code and repositories in scope for code-level review, often open-source projects. Updated daily.',
  alternates: { canonical: '/programs/source-code' },
  openGraph: {
    title: 'Source Code Bug Bounty Programs · bounty.index',
    description: 'Programs with source code in scope, ranked by max payout.',
    type: 'website',
  },
};

export default function SourceCodePresetPage() {
  return (
    <PresetView
      h1="Source Code Bug Bounty Programs"
      answer={(n) =>
        `${n.toLocaleString()} public bug bounty programs list source code repositories in scope for review.`
      }
      intro="Programs that put source code and repositories in scope, often open-source projects inviting code-level review. Ranked by max payout."
      filters={{ assetType: ['source_code'], sort: 'reward' }}
      fullFilterHref="/programs?assetType=source_code&sort=reward"
      faq={(n) => [
        {
          question: 'What is a source code bug bounty program?',
          answer:
            'A program that includes source code or code repositories as in-scope targets, inviting researchers to review the code directly rather than only testing a running application.',
        },
        {
          question: 'How many source code bug bounty programs are there?',
          answer: `bounty.index tracks ${n.toLocaleString()} public programs with source code in scope, updated daily.`,
        },
      ]}
    />
  );
}
