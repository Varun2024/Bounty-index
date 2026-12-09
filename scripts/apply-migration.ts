import 'dotenv/config';
import postgres from 'postgres';
import { readFileSync } from 'node:fs';

// One-off migration applier: `tsx scripts/apply-migration.ts migrations/006_*.sql`.
// Matches how the hand-written migrations/*.sql are applied against Neon.
const file = process.argv[2];
if (!file) {
  console.error('usage: tsx scripts/apply-migration.ts <path-to-sql>');
  process.exit(1);
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL not set');
  process.exit(1);
}

async function main(): Promise<void> {
  const sql = postgres(url!, { max: 1 });
  try {
    const ddl = readFileSync(file, 'utf8');
    await sql.unsafe(ddl);
    console.log(`applied ${file}`);
  } finally {
    await sql.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
