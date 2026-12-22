#!/usr/bin/env node
// Fails if secret-looking values appear in the given paths (source tree or built bundle).
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SKIP_DIRS = new Set(['node_modules', '.git', '.visual', 'coverage']);
const TEXT_EXT = /\.(m?[jt]sx?|json|html|css|md|sql|toml|ya?ml|env|txt|webmanifest|map)$/i;

function jwtRole(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
    return typeof payload.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

export const RULES = [
  { id: 'supabase-secret-key', re: /sb_secret_[A-Za-z0-9_-]{8,}/g },
  { id: 'private-key', re: /-----BEGIN (?:RSA |EC |OPENSSH |)PRIVATE KEY-----/g },
  { id: 'postgres-url-with-password', re: /postgres(?:ql)?:\/\/[^\s:/@]+:[^\s@/]{3,}@[^\s]+/g },
  { id: 'service-role-jwt', re: /eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, test: (m) => { const r = jwtRole(m); return r !== null && r !== 'anon'; } },
];

export function scanText(text) {
  const hits = [];
  for (const rule of RULES) {
    for (const m of text.matchAll(rule.re)) {
      if (rule.test && !rule.test(m[0])) continue;
      hits.push({ rule: rule.id, index: m.index });
    }
  }
  return hits;
}

function* walk(p) {
  const st = statSync(p);
  if (st.isDirectory()) {
    for (const name of readdirSync(p)) if (!SKIP_DIRS.has(name)) yield* walk(join(p, name));
  } else if (TEXT_EXT.test(p) && st.size < 5_000_000) {
    yield p;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const roots = process.argv.slice(2);
  let files = 0;
  const findings = [];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    for (const f of walk(root)) {
      files++;
      for (const h of scanText(readFileSync(f, 'utf8'))) findings.push(`${relative(process.cwd(), f)} [${h.rule}]`);
    }
  }
  if (findings.length) {
    console.error(`scan-secrets: ${findings.length} finding(s):\n  ${findings.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`scan-secrets: ${files} file(s) clean.`);
}
