#!/usr/bin/env node
// Cross-platform runner for the disposable-PostgreSQL tests (works in cmd, PowerShell, Git Bash).
// Uses ILP_TEST_PG if set; on Linux/macOS falls back to the local Unix-socket cluster.
// NEVER point ILP_TEST_PG at the production Supabase database.
import { spawnSync } from 'node:child_process';
import { userInfo } from 'node:os';

const env = { ...process.env };
if (!env.ILP_TEST_PG && process.platform !== 'win32') {
  env.ILP_TEST_PG = `postgresql://${userInfo().username}@localhost/postgres?host=/var/run/postgresql`;
}
if (!env.ILP_TEST_PG) console.warn('test:db: ILP_TEST_PG is not set; the database tests will be skipped.');
const r = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', 'tests/db'], { stdio: 'inherit', env });
process.exit(r.status ?? 1);
