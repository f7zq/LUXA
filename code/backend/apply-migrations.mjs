// Applies migration files to the project named by SUPABASE_REF, in the order you pass them.
//   SUPABASE_REF=... SUPABASE_ACCESS_TOKEN=... node apply-migrations.mjs 001_accounts.sql 002_security.sql ...
// Every file is idempotent, so re-running is safe.
import { readFileSync } from 'node:fs';
import { mg } from '../shared/staging.mjs';
const files = process.argv.slice(2);
if (!files.length) {
  console.error('pass the migration files in order, e.g. node apply-migrations.mjs 001_accounts.sql 002_security.sql');
  process.exit(2);
}
for (const f of files) {
  const sql = readFileSync(new URL(`migrations/${f}`, import.meta.url), 'utf8');
  const r = await mg('POST', '/database/query', { query: sql });
  console.log(f, r.status, r.status === 201 ? 'applied' : (await r.text()).slice(0, 400));
  if (r.status !== 201) process.exit(1);
}
