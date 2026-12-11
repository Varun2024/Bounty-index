import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { db, schema } from '../lib/db/client';
import { validateDiscordWebhookUrl, formatDigestEmbed, postDiffToWebhook, type DigestProgram } from '../lib/discord';
import { deliverFilterAlerts } from '../lib/ingest/deliver-filter-alerts';

// Live smoke test for Discord filter-sub delivery (PLAN_DISCORD_V2.md P2 exit gate).
//
// Usage:
//   tsx scripts/smoke-filter-alerts.ts <discord-webhook-url> [sinceDays=14] [platform=hackerone]
// or set SMOKE_WEBHOOK_URL / FEEDBACK_WEBHOOK_URL in the env and omit the first arg.
//
// What it does, in order:
//   1. Posts ONE labelled sample digest to the webhook — proves embed rendering + delivery (always).
//   2. Inserts a TEMP filter-sub (platform filter) tied to an existing user, runs the real
//      deliverFilterAlerts() over the last `sinceDays`, prints the report, then DELETES the temp sub
//      in a finally block — proves the real matching + grouping + DB path end to end.
// Only the sample post is guaranteed visible; the real run only posts if programs actually changed /
// launched in the window (that is the honest signal).

const webhook = process.argv[2] || process.env.SMOKE_WEBHOOK_URL || process.env.FEEDBACK_WEBHOOK_URL || '';
const sinceDays = Number(process.argv[3] ?? 14);
const platform = process.argv[4] || 'hackerone';

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL not set — point dotenv at a .env with the Neon URL');
  const v = validateDiscordWebhookUrl(webhook);
  if (!v.ok || !v.normalized) throw new Error(`webhook invalid: ${v.error ?? 'missing'} (pass it as argv[2] or set SMOKE_WEBHOOK_URL)`);
  const url = v.normalized;

  // --- 1. Guaranteed-visible sample digest ---------------------------------
  const sample: DigestProgram[] = [
    { name: 'Acme Corp', platformLabel: 'HackerOne', url: 'https://bountyindex.in/programs/hackerone/acme', isNew: true },
    { name: 'Globex', platformLabel: 'Bugcrowd', url: 'https://bountyindex.in/programs/bugcrowd/globex', isNew: false, summary: '+3 added · reward $50k → $75k' },
  ];
  const sampleEmbed = formatDigestEmbed(sample, { label: 'SMOKE TEST', viewUrl: 'https://bountyindex.in/programs?platform=hackerone' });
  const r1 = await postDiffToWebhook(url, sampleEmbed);
  console.log(`[1/2] sample digest POST → ok=${r1.ok} status=${r1.status} broken=${r1.broken} retryable=${r1.retryable}`);
  if (!r1.ok) throw new Error('sample digest failed to deliver — webhook is wrong or dead; aborting before touching the DB');

  // --- 2. Real pipeline against a temp sub ----------------------------------
  const [user] = await db.select({ id: schema.users.id }).from(schema.users).limit(1);
  if (!user) {
    console.log('[2/2] no users in DB — skipping the real-pipeline leg (sample delivery already proved the webhook)');
    return;
  }

  const sinceTime = new Date(Date.now() - sinceDays * 24 * 60 * 60 * 1000);
  const [inserted] = await db
    .insert(schema.discordFilterSubs)
    .values({ userId: user.id, webhookUrl: url, label: `SMOKE ${new Date().toISOString().slice(0, 16)}`, filterJson: { platform: [platform] }, newOnly: false })
    .returning({ id: schema.discordFilterSubs.id });
  console.log(`[2/2] inserted temp sub id=${inserted.id} (platform=${platform}, since=${sinceDays}d → ${sinceTime.toISOString()})`);

  try {
    const report = await deliverFilterAlerts(sinceTime);
    console.log('[2/2] deliverFilterAlerts report:', JSON.stringify(report));
    if (report.webhooksPosted === 0) {
      console.log('     (no real digest posted — nothing matching changed/launched in the window; matching path ran clean)');
    } else {
      console.log('     real digest delivered — check the channel for a second message with live data');
    }
  } finally {
    await db.delete(schema.discordFilterSubs).where(eq(schema.discordFilterSubs.id, inserted.id));
    console.log(`[2/2] cleaned up temp sub id=${inserted.id}`);
  }
}

main()
  .then(() => {
    console.log('smoke test done');
    process.exit(0);
  })
  .catch((err) => {
    console.error('smoke test FAILED:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
