import type { Metadata } from 'next';
import { PresetView } from '../_preset-view';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Mobile App Bug Bounty Programs · bounty.index',
  description:
    'Public bug bounty programs with Android or iOS apps in scope, ranked by max payout. Updated daily, no signup.',
  alternates: { canonical: '/programs/mobile' },
  openGraph: {
    title: 'Mobile App Bug Bounty Programs · bounty.index',
    description: 'Programs with Android or iOS apps in scope, ranked by max payout.',
    type: 'website',
  },
};

export default function MobilePresetPage() {
  return (
    <PresetView
      h1="Mobile App Bug Bounty Programs"
      answer={(n) =>
        `${n.toLocaleString()} public bug bounty programs accept mobile apps (Android or iOS) in scope, ranked here by maximum payout.`
      }
      intro="Programs with Android or iOS applications listed as in-scope targets. Ranked by max payout; filter further by platform."
      filters={{ assetType: ['android', 'ios'], sort: 'reward' }}
      fullFilterHref="/programs?assetType=android,ios&sort=reward"
      faq={(n) => [
        {
          question: 'Which platforms have the most mobile bug bounty programs?',
          answer:
            'HackerOne, Bugcrowd, and Intigriti host the largest number of programs with Android and iOS apps in scope. bounty.index aggregates all of them in one place.',
        },
        {
          question: 'How many mobile app bug bounty programs are there?',
          answer: `As of today, ${n.toLocaleString()} public programs list a mobile app (Android or iOS) in scope, updated daily from the source platforms.`,
        },
      ]}
    />
  );
}
