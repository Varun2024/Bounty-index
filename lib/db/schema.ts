import { pgTable, text, integer, timestamp, boolean, jsonb, index, uniqueIndex, serial, primaryKey } from 'drizzle-orm/pg-core';
import type { AdapterAccountType } from 'next-auth/adapters';

export const programs = pgTable(
  'programs',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull(),
    platform: text('platform').notNull(), // hackerone | bugcrowd | intigriti | yeswehack | federacy | hackenproof | selfhosted
    name: text('name').notNull(),
    handle: text('handle'), // platform-specific handle, e.g. h1 "shopify"
    url: text('url').notNull(),
    programType: text('program_type').notNull().default('bounty'), // bounty | vdp | private
    offersBounty: boolean('offers_bounty').notNull().default(false),
    offersSwag: boolean('offers_swag').notNull().default(false),
    managed: boolean('managed').notNull().default(false),
    minBounty: integer('min_bounty'),
    maxBounty: integer('max_bounty'),
    currency: text('currency').default('USD'),
    submissionState: text('submission_state'), // open | paused | closed
    safeHarbor: text('safe_harbor'), // full | partial | none | null (unknown). Populated where source exposes it (Bugcrowd today).
    lastUpdatedAt: timestamp('last_updated_at', { withTimezone: true }),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).notNull().defaultNow(),
    raw: jsonb('raw'), // original record from source for debugging
    searchText: text('search_text'), // denormalized text for FTS; tsvector generated via SQL
    // Denormalized count of in-scope assets, kept fresh in lib/ingest/upsert-scopes.ts. Used only as
    // the Hunt-score tie-breaker in the list ORDER BY (migration 006); the published score ignores it.
    inScopeCount: integer('in_scope_count').notNull().default(0),
  },
  (t) => ({
    slugPlatformUq: uniqueIndex('programs_slug_platform_uq').on(t.platform, t.slug),
    platformIdx: index('programs_platform_idx').on(t.platform),
    firstSeenIdx: index('programs_first_seen_idx').on(t.firstSeenAt),
  }),
);

export const scopes = pgTable(
  'scopes',
  {
    id: serial('id').primaryKey(),
    programId: integer('program_id')
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    identifier: text('identifier').notNull(), // e.g. *.shopify.com, com.shopify.app, github.com/org/repo
    assetType: text('asset_type').notNull(), // url | wildcard | android | ios | api | source_code | hardware | smart_contract | other
    inScope: boolean('in_scope').notNull().default(true),
    eligibleForBounty: boolean('eligible_for_bounty').notNull().default(true),
    severity: text('severity'), // critical | high | medium | low | none
    instruction: text('instruction'),
  },
  (t) => ({
    programIdx: index('scopes_program_idx').on(t.programId),
    identifierIdx: index('scopes_identifier_idx').on(t.identifier),
    assetTypeIdx: index('scopes_asset_type_idx').on(t.assetType),
    // Natural key for ingest upsert. Replaces the daily DELETE+INSERT pattern that was
    // burning ~95% of our WAL. See scripts/dedup-scopes.mjs for the one-time dedup.
    naturalKey: uniqueIndex('scopes_program_identifier_asset_uq').on(t.programId, t.identifier, t.assetType),
  }),
);

export const sources = pgTable('sources', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(), // 'bounty-targets-data', 'hackerone-api', etc.
  url: text('url').notNull(),
  lastRunAt: timestamp('last_run_at', { withTimezone: true }),
  lastStatus: text('last_status'), // ok | error
  lastError: text('last_error'),
});

export const ingestRuns = pgTable('ingest_runs', {
  id: serial('id').primaryKey(),
  sourceId: integer('source_id')
    .notNull()
    .references(() => sources.id, { onDelete: 'cascade' }),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
  status: text('status').notNull().default('running'), // running | ok | error
  programsUpserted: integer('programs_upserted').default(0),
  scopesUpserted: integer('scopes_upserted').default(0),
  error: text('error'),
});

export const programSnapshots = pgTable(
  'program_snapshots',
  {
    id: serial('id').primaryKey(),
    programId: integer('program_id')
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    ingestRunId: integer('ingest_run_id').references(() => ingestRuns.id, { onDelete: 'set null' }),
    capturedAt: timestamp('captured_at', { withTimezone: true }).notNull().defaultNow(),
    contentHash: text('content_hash').notNull(),
    payload: jsonb('payload').notNull(),
  },
  (t) => ({
    programCapturedIdx: index('program_snapshots_program_captured_idx').on(t.programId, t.capturedAt),
    programHashIdx: index('program_snapshots_program_hash_idx').on(t.programId, t.contentHash),
  }),
);

// Disclosed bug-bounty reports scraped from public sources (H1 Hacktivity first).
// The one public record of what programs ACTUALLY pay + how fast they respond —
// data the upstream mirror can't have. See docs/plans/PLAN_DISCLOSED_REPORTS.md.
// Immutable + append-only (moat rule 1): no update/delete job, ever. A report is
// fixed once disclosed, so ingest is insert-if-new on (platform, external_id)
// (onConflictDoNothing) — NOT the hash-vs-latest compare maybeSnapshot uses for
// mutable program state. content_hash only makes a corrected re-crawl detectable;
// it never overwrites history. program_id is nullable: unmapped reports are stored
// with the raw handle and resolved on a later run, never blocking ingest.
// bounty_amount is nullable = "not disclosed" (never 0 — honor hide-amount choices).
export const disclosedReports = pgTable(
  'disclosed_reports',
  {
    id: serial('id').primaryKey(),
    platform: text('platform').notNull(), // hackerone | bugcrowd | ...
    externalId: text('external_id').notNull(), // report id / canonical URL
    programId: integer('program_id').references(() => programs.id, { onDelete: 'set null' }), // nullable
    programHandle: text('program_handle'), // raw handle, for later mapping
    title: text('title'),
    severity: text('severity'), // normalized to our vocab where possible
    bountyAmount: integer('bounty_amount'), // null = not disclosed, never 0
    currency: text('currency'), // no default — the report states its own
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    firstResponseAt: timestamp('first_response_at', { withTimezone: true }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    disclosedAt: timestamp('disclosed_at', { withTimezone: true }).notNull(),
    researcher: text('researcher'), // nullable, only if public
    contentHash: text('content_hash').notNull(), // detects a corrected re-crawl
    payload: jsonb('payload').notNull(), // raw record for reprocessing without re-crawl
    capturedAt: timestamp('captured_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    platformExternalUq: uniqueIndex('disclosed_reports_platform_external_uq').on(t.platform, t.externalId),
    programDisclosedIdx: index('disclosed_reports_program_disclosed_idx').on(t.programId, t.disclosedAt),
  }),
);

// --- Auth.js v5 tables (Drizzle adapter shape) ---
// User rows are created on first OAuth sign-in via @auth/drizzle-adapter.
// See https://authjs.dev/getting-started/adapters/drizzle for the required shape.

export const users = pgTable('user', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text('name'),
  email: text('email').unique(),
  emailVerified: timestamp('emailVerified', { mode: 'date', withTimezone: true }),
  image: text('image'),
  // ponytail: existing rows backfill to the push time, not their real signup time (unrecoverable). Accurate from here on.
  createdAt: timestamp('createdAt', { mode: 'date', withTimezone: true }).notNull().defaultNow(),
});

export const accounts = pgTable(
  'account',
  {
    userId: text('userId')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').$type<AdapterAccountType>().notNull(),
    provider: text('provider').notNull(),
    providerAccountId: text('providerAccountId').notNull(),
    refresh_token: text('refresh_token'),
    access_token: text('access_token'),
    expires_at: integer('expires_at'),
    token_type: text('token_type'),
    scope: text('scope'),
    id_token: text('id_token'),
    session_state: text('session_state'),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.provider, t.providerAccountId] }),
  }),
);

export const sessions = pgTable('session', {
  sessionToken: text('sessionToken').primaryKey(),
  userId: text('userId')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expires: timestamp('expires', { mode: 'date', withTimezone: true }).notNull(),
});

export const verificationTokens = pgTable(
  'verificationToken',
  {
    identifier: text('identifier').notNull(),
    token: text('token').notNull(),
    expires: timestamp('expires', { mode: 'date', withTimezone: true }).notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.identifier, t.token] }),
  }),
);

// --- Per-user state (cross-device sync for watchlist + compare) ---

export const userWatchlist = pgTable(
  'user_watchlist',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    programId: integer('program_id')
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.userId, t.programId] }),
    userIdx: index('user_watchlist_user_idx').on(t.userId),
  }),
);

export const userCompare = pgTable(
  'user_compare',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    programId: integer('program_id')
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.userId, t.programId] }),
    userIdx: index('user_compare_user_idx').on(t.userId),
  }),
);

// Community response-time reports. Signed-in required. One row per (user, program) —
// resubmission updates the same row. Aggregates are public (median first-response, count).
// Individual rows are not exposed to other users; the moat is peer-sourced trust.
export const userReports = pgTable(
  'user_reports',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    programId: integer('program_id')
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).notNull(),
    firstResponseAt: timestamp('first_response_at', { withTimezone: true }), // null = still waiting
    comment: text('comment'), // optional 120-char note ("slow during holidays" etc.)
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.userId, t.programId] }),
    programIdx: index('user_reports_program_idx').on(t.programId),
  }),
);

// Private per-program notes. Signed-in only — this feature is intentionally not
// mirrored to localStorage; it's a lock-in feature (see moat.md B2).
export const userNotes = pgTable(
  'user_notes',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    programId: integer('program_id')
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    content: text('content').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.userId, t.programId] }),
    userIdx: index('user_notes_user_idx').on(t.userId),
  }),
);

// Named filter presets. `query` is a URL query string without the leading `?`, e.g.
// `platform=hackerone&minReward=1000&sort=reward`. Signed-out users get the same shape in
// localStorage (with client-generated string ids) and it merges into this table on sign-in.
export const userSavedFilters = pgTable(
  'user_saved_filters',
  {
    id: serial('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    query: text('query').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index('user_saved_filters_user_idx').on(t.userId),
    uniqueName: uniqueIndex('user_saved_filters_user_name_idx').on(t.userId, t.name),
  }),
);

// Discord webhook subscriptions. One row per (user, program, url) subscription.
// See docs/plans/PLAN_DISCORD.md for the full design.
// The webhook_url is validated at write time to only accept Discord's webhook hosts
// (prevents SSRF). broken_at is set on 404/401 delivery failures — no further attempts
// until the user re-saves. last_delivered_at guards against double-sends on cron retries.
export const discordWebhooks = pgTable(
  'discord_webhooks',
  {
    id: serial('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    programId: integer('program_id')
      .notNull()
      .references(() => programs.id, { onDelete: 'cascade' }),
    webhookUrl: text('webhook_url').notNull(),
    label: text('label'),
    lastDeliveredAt: timestamp('last_delivered_at', { withTimezone: true }),
    brokenAt: timestamp('broken_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userProgramUrlUq: uniqueIndex('discord_webhooks_user_program_url_uq').on(t.userId, t.programId, t.webhookUrl),
    programActiveIdx: index('discord_webhooks_program_active_idx').on(t.programId),
    userIdx: index('discord_webhooks_user_idx').on(t.userId),
  }),
);

// Filter/saved-search subscriptions (Discord v2). The subscription is a predicate
// (structured ProgramFilters) rather than a fixed program. See PLAN_DISCORD_V2.md.
export const discordFilterSubs = pgTable(
  'discord_filter_subs',
  {
    id: serial('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    webhookUrl: text('webhook_url').notNull(),
    label: text('label'),
    filterJson: jsonb('filter_json').notNull(), // structured ProgramFilters
    newOnly: boolean('new_only').notNull().default(false),
    lastDeliveredAt: timestamp('last_delivered_at', { withTimezone: true }),
    brokenAt: timestamp('broken_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index('discord_filter_subs_user_idx').on(t.userId),
  }),
);

// Per-account MCP API tokens. The MCP read tools are public; WRITE/action tools (subscribe, etc.)
// require one of these in the Authorization: Bearer header. We store only the SHA-256 hash of the
// token (never the plaintext); the plaintext is shown to the user once at creation. revokedAt set =
// dead. See app/api/mcp/v2/route.ts (withMcpAuth) and lib/mcp-tokens.ts.
export const mcpTokens = pgTable(
  'mcp_tokens',
  {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    label: text('label'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (t) => ({
    userIdx: index('mcp_tokens_user_idx').on(t.userId),
  }),
);

// MCP endpoint usage log. One row per POST (JSON-RPC call) to /api/mcp or /api/mcp/v2.
// There are no MCP "users" (the endpoint is unauthenticated), so distinct ip / (ip, ua) is
// the only honest proxy for "how many are using it". Includes the handshake/tools-list
// POSTs clients auto-fire, which still mean a client connected. See app/admin/page.tsx.
export const mcpHits = pgTable(
  'mcp_hits',
  {
    id: serial('id').primaryKey(),
    ts: timestamp('ts', { withTimezone: true }).notNull().defaultNow(),
    version: text('version').notNull(), // 'v1' | 'v2'
    ip: text('ip'),
    ua: text('ua'),
    tool: text('tool'), // JSON-RPC method or tools/call target, e.g. 'payout_stats', 'initialize'. null if unparseable.
    durationMs: integer('duration_ms'), // handler wall-time for this call, for latency telemetry
  },
  (t) => ({
    tsIdx: index('mcp_hits_ts_idx').on(t.ts),
    // Per-IP rate-limit count walks (ip, ts) over a short window; see app/api/mcp/_shared.ts.
    ipTsIdx: index('mcp_hits_ip_ts_idx').on(t.ip, t.ts),
  }),
);

// Singleton-ish key/value store for admin-editable site config (announcement strip, nudge
// timing/caps, banner copy). One row per config domain; see lib/site-config.ts. Kept tiny and
// cached (revalidateTag on write) so it is never a per-request DB read on the hot layout path.
export const appConfig = pgTable('app_config', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type Program = typeof programs.$inferSelect;
export type NewProgram = typeof programs.$inferInsert;
export type Scope = typeof scopes.$inferSelect;
export type NewScope = typeof scopes.$inferInsert;
export type ProgramSnapshot = typeof programSnapshots.$inferSelect;
export type NewProgramSnapshot = typeof programSnapshots.$inferInsert;
export type DisclosedReport = typeof disclosedReports.$inferSelect;
export type NewDisclosedReport = typeof disclosedReports.$inferInsert;
export type User = typeof users.$inferSelect;
