# CLAUDE.md — Iron Log Pro (permanent project instructions)

Derived from `docs/spec/AGENTS.md` and the owner's master development prompt (2026-12-21).
These rules apply to every phase and every session. If anything here conflicts with a later,
explicit instruction from the owner, the owner's instruction wins and the change is logged in
`docs/DECISION_LOG.md`.

## 1. Product in one paragraph
Iron Log Pro is a private, single-user, offline-first PWA for strength training: workout
planning, RIR-based double progression, meso/macrocycles, workout logging with timestamp-based
timers, statistics, body progress, nutrition/activity logging, and Iron Coach (a deterministic,
rule-based recommendation system). One owner account, no public sign-up, no subscriptions, no
social features, no external AI.

## 2. Sources of truth (read before any work)
`docs/spec/`: MASTER_SPEC.md, PRODUCT_DECISIONS.md, TECHNICAL_ARCHITECTURE.md,
DATABASE_SCHEMA.md, TRAINING_ENGINE_SPEC.md, DESIGN_SYSTEM.md, MIGRATION_PLAN.md,
DEVELOPMENT_ROADMAP.md, TESTING_STRATEGY.md, TICKET_BACKLOG.md / .xlsx / tickets.json,
CODEX_PROMPTS/NN-master-prompt.md.

- The Hungarian requirement texts are binding.
- Latest approved decision overrides earlier ones (round 9 > round 1). The "Feloldások" section
  of PRODUCT_DECISIONS.md is authoritative for listed conflicts.
- Contradictions found during work: document the conflict and the chosen resolution in
  `docs/DECISION_LOG.md`. Never resolve silently.
- Never silently remove, simplify or replace approved functionality. If something cannot be
  built in this environment, mark the ticket `Blocked` or `Deferred` with the reason.
- `docs/spec/` is read-only. Do not edit the original specification files.

## 3. Hard restrictions (owner-imposed, non-negotiable)
- No GitHub access of any kind: no clone, push, PR, remote creation. A local `git` repository
  inside the workspace is allowed for change tracking only; `.git` is not shipped in ZIPs.
- No deployment to Vercel or any host. CI/deploy configuration may be *written* but never run
  against real infrastructure. The owner manages GitHub, hosting and deployment.
- No connection to, and no modification of, the production Supabase project. SQL migrations are
  delivered as separate, reviewable, additive files and are never executed against production.
- Never delete, overwrite, truncate or migrate production data. No `DROP`/`TRUNCATE`/destructive
  SQL in any migration without explicit owner approval.
- No production credentials in automated tests. Tests use in-memory fakes, mocked services,
  local fixtures or a disposable local PostgreSQL.
- Frontend may contain only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (via env).
  Never `service_role`, secret keys or DB passwords — not in code, docs, fixtures or logs.
- No paid services without explicit approval. No external AI APIs. No analytics/telemetry
  service receives personal fitness, nutrition, body or health data.
- No v6 data import. The Supabase project is treated as empty (owner wipes it himself, D-11);
  all Pro objects live in schema `pro` (D-13), private photos in bucket `pro-photos`.
- Every migration must pass `npm run check:migrations` (no DROP/TRUNCATE/DELETE/RENAME, no
  grants to anon/public, DDL and writes only in `pro`). Owner connection steps and the ordered
  migration list are kept current in `docs/setup/SETUP_GUIDE_HU.md`.
- No native Apple integration (Health, Watch, widgets) unless Phase 12 is separately approved;
  Phase 12 is a feasibility investigation only.
- If an environment limitation blocks a requirement, report it — do not work around a restriction.

## 4. Stack
React + TypeScript (strict) + Vite, Tailwind CSS, shadcn/ui on top of a custom Iron Log Pro
design system, Supabase (Postgres, Auth with email OTP code, private Storage), IndexedDB,
PWA, Vitest. npm with committed `package-lock.json`. Verify current official docs before using
provider-specific APIs/config (Supabase, Vite, Tailwind, shadcn, PWA tooling).

## 5. Architecture boundaries
```
src/app        router, shell, providers (clock, id generator, repositories)
src/domain/{profile,exercise,equipment,program,cycle,workout,stats,body,nutrition,coach}
src/engine     pure TS, no IO, no Date.now(), versioned rule config, deterministic
src/data/{schema,local,remote,sync,backup}
src/ui         tokens + components;  src/features  screens
src/test       fixtures
supabase/migrations   reviewable SQL, never auto-applied
```
- Engine and statistics: pure functions, immutable input, injected clock, no network. Every
  recommendation carries `{kind, severity, confidence, sourceIds, reasonHu, before, after,
  ruleVersion, fingerprint}`.
- Validation at every boundary (UI input, IndexedDB read, remote DTO, backup restore).
- Repository interfaces + typed DTOs; UI never talks to Supabase directly.

## 6. Data, sync and security rules
- IndexedDB: versioned schema; owner-scoped stores; entity write and outbox entry in one
  transaction; active workout draft is local-only and autosaved on every change.
- Sync: durable idempotent outbox (mutation_id), record-level LWW with deterministic tie-break
  (logical timestamp → device id → sequence), tombstones participate, server cursor is a
  monotonic server sequence (never client time). Replay of an old mutation never overwrites.
- Never silently lose locally recorded workout data. Pending vs synced state is always visible.
- Timers are deadline/timestamp based and survive backgrounding and reload.
- Auth: email OTP *code* entered in-app (not magic link), `shouldCreateUser: false`, no
  password reset, owner UUID allow-list enforced server-side (RLS), safe refresh, rate-limit
  handling without retry storms. Logout purges local sensitive data after unsynced warning.
- RLS on every owner table and on Storage for select/insert/update/delete with both `USING`
  and `WITH CHECK`. Photos only via private bucket + signed URLs.
- Logs and error reports: structured codes only; no email, token, photo, note or body data.

## 7. Language, units, formatting
- All user-facing text in Hungarian (navigation, buttons, forms, validation, errors,
  notifications, exercise texts, recommendations, charts, settings, help).
- Source code, identifiers, DB names, commit messages, technical docs: English.
- Metric only. Hungarian formatting: decimal comma, `2026. 12. 21.` style dates, `Europe/Budapest`
  default local day, timezone recorded. Robust numeric parsing (accept `72,5` and `72.5`).
- Mobile nav (exact order): Kezdőlap · Edzés · Edzésterv · Fejlődés · Továbbiak.

## 8. Design rules (summary of DESIGN_SYSTEM.md)
Graphite/lime, dark/light/system, predefined accents (lime/cyan/blue/orange), iPhone 16 Plus
first, full desktop dashboard (nav rail + grid). Inputs ≥16px font (no iOS zoom), ≥44px touch
targets, sticky one-row rest timer, no sound/vibration, no popup on set check, current exercise
expanded, non-blocking animations, `prefers-reduced-motion`, text + colour for status, keyboard
support, defined empty/offline/loading/error/unauthorized states. No greeting filler. Original or
licensed assets only; exercise images on detail page only.

## 9. Training engine & Iron Coach guardrails
- Implement TRAINING_ENGINE_SPEC.md exactly; its numeric defaults are *engineering assumptions*
  kept in a versioned config and flagged for validation before release.
- Never auto-modify an active plan; every change = preview + explicit approval; immediate undo
  where supported; accepted history immutable; dismissals stored as internal fingerprints.
- Never fabricate data, physiological conclusions or results. Missing data → explicit
  uncertainty (low confidence / "nincs elég adat"). No diagnosis, no injury inference, no
  automatic restrictive nutrition advice, no probability claims.

## 10. Phase workflow
One phase at a time; scope limited to that phase's tickets. Per phase:
1 review spec + tickets → 2 dependencies/existing code → 3 plan → 4 implement → 5 tests →
6 run verification → 7 manual functional check (headless Chrome desktop/responsive) →
8 fix → 9 update docs/tracking → 10 full project ZIP `Iron_Log_Pro_Phase_NN.zip`
(final: `Iron_Log_Pro_Final.zip`) → Hungarian phase report → continue with the next phase (D-15); stop only when an owner approval is
genuinely required (paid service, irreversible step, product choice that blocks work).

Verification commands before closing any phase with code:
```
npm ci && npm run typecheck && npm run lint && npm run verify && npm run build
# verify = check:migrations + check:tracking + test
```
Then `npm run visual-check` (headless Chrome on the build: overflow, nav, touch targets, themes,
reduced motion, PWA offline) and review the screenshots in `.visual/`.
Record the exact commands and their real output summary. Never claim unexecuted tests passed.
Never claim real iPhone testing.

## 11. Ticket tracking
- Machine-readable: `tracking/tickets.json`; human-readable: `docs/DEVELOPMENT_REPORT.md`.
- Fields: id, phase, priority, dependencies, description, acceptance criteria, status,
  implementation summary, testing results, known limitations, outstanding issues.
- Status enum: Planned · In Progress · Testing · Review · Completed · Blocked · Deferred
  (original Hungarian values map: Tervezett→Planned, Halasztott→Deferred).
- `Completed` only when the feature works and its acceptance criteria were manually verified by
  the agent and recorded in `manualVerification` (D-14; headless Chrome for UI). `npm run
  check:tracking` rejects Completed without recorded verification. Records from earlier phases
  are kept. Edit `tracking/tickets.json`, then `npm run report` regenerates the report.

## 12. ZIP contents
Include: source, assets, package.json, package-lock.json, config templates, `.env.example`,
migrations, tests, docs (incl. this file and `docs/spec/`), tracking, development report,
install/run/deploy instructions. Exclude: node_modules, `.env*` with real values, secrets,
tokens, private user data, build output and caches, `.git`. Each ZIP is complete, not a delta.
