import type { Metadata } from 'next';
import { PresetView } from '../_preset-view';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Hardware & IoT Bug Bounty Programs · bounty.index',
  description:
    'Public bug bounty programs with physical hardware, IoT devices, and embedded systems in scope. A smaller, specialised surface. Updated daily.',
  alternates: { canonical: '/programs/hardware' },
  openGraph: {
    title: 'Hardware & IoT Bug Bounty Programs · bounty.index',
    description: 'Programs with hardware and IoT devices in scope, ranked by max payout.',
    type: 'website',
  },
};

export default function HardwarePresetPage() {
  return (
    <PresetView
      h1="Hardware & IoT Bug Bounty Programs"
      answer={(n) =>
        `${n.toLocaleString()} public bug bounty programs list hardware and IoT devices in scope.`
      }
      intro="Programs with physical hardware, IoT devices, and embedded systems in scope. A smaller, specialised surface. Ranked by max payout."
      filters={{ assetType: ['hardware'], sort: 'reward' }}
      fullFilterHref="/programs?assetType=hardware&sort=reward"
      faq={(n) => [
        {
          question: 'What is a hardware bug bounty program?',
          answer:
            'A program that includes physical devices, IoT hardware, or embedded systems as in-scope targets, rewarding vulnerabilities found in the device or its firmware.',
        },
        {
          question: 'How many hardware bug bounty programs are there?',
          answer: `bounty.index tracks ${n.toLocaleString()} public programs with hardware or IoT targets in scope, updated daily.`,
        },
      ]}
    />
  );
}
