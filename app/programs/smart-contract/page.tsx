import type { Metadata } from 'next';
import { PresetView } from '../_preset-view';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Smart Contract & Web3 Bug Bounty Programs · bounty.index',
  description:
    'Public web3 and crypto bug bounty programs with smart contracts in scope, where the largest payouts in the industry are found. Updated daily.',
  alternates: { canonical: '/programs/smart-contract' },
  openGraph: {
    title: 'Smart Contract & Web3 Bug Bounty Programs · bounty.index',
    description: 'Crypto and web3 programs with smart contracts in scope, ranked by max payout.',
    type: 'website',
  },
};

export default function SmartContractPresetPage() {
  return (
    <PresetView
      h1="Smart Contract & Web3 Bug Bounty Programs"
      answer={(n) =>
        `${n.toLocaleString()} public bug bounty programs list smart contracts and on-chain code in scope, where the largest crypto payouts in the industry are found.`
      }
      intro="Web3 and crypto programs with smart contracts and on-chain code in scope, led by Immunefi. Ranked by max payout."
      filters={{ assetType: ['smart_contract'], sort: 'reward' }}
      fullFilterHref="/programs?assetType=smart_contract&sort=reward"
      faq={(n) => [
        {
          question: 'Where are the highest crypto bug bounties?',
          answer:
            'Smart contract programs, most of them on Immunefi, post the largest maximum payouts in the industry, often reaching seven figures for critical on-chain vulnerabilities.',
        },
        {
          question: 'How many smart contract bug bounty programs are there?',
          answer: `bounty.index tracks ${n.toLocaleString()} public programs with smart contracts or on-chain code in scope, updated daily.`,
        },
      ]}
    />
  );
}
