# Iron Log Pro

Private, single-user, offline-first strength-training PWA (React, TypeScript, Vite, Tailwind,
shadcn/ui, Supabase, IndexedDB). User interface in Hungarian; code and technical docs in English.

**Current state: 1.0.0 (Phase 11) — go-live ready: CI with a disposable Postgres job, read-only live checks, redacted local error log, step-by-step Hungarian go-live guide (`docs/setup/ELESITES_HU.md`)** (plus Phase 09 Iron Coach, Phase 08 body and lifestyle, Phase 07 statistics, Phase 06 workout logging, Phase 05 engine and cycles, the Phase 04 plan editor catalog, equipment, auth, database and offline sync). Without Supabase configuration the app runs in local mode
(IndexedDB only); with it, email-OTP sign-in and background sync are active. See `docs/architecture/SYNC.md`. Features arrive phase by phase (see `docs/DEVELOPMENT_REPORT.md`).

## Repository layout
| Path | Content |
|---|---|
| `CLAUDE.md` | Permanent project rules for the development agent |
| `docs/spec/` | Approved specification package (read-only source of truth) |
| `docs/DECISION_LOG.md` | Owner decisions and resolved contradictions |
| `docs/phase-00/` | Phase 00 plan, baseline, clean-start/cutover, cost & dependency review, phase report |
| `docs/setup/SETUP_GUIDE_HU.md` | How the owner connects Supabase, GitHub and Vercel; ordered migration list |
| `docs/DEVELOPMENT_REPORT.md` | Generated ticket report |
| `tracking/tickets.json` | Machine-readable status of all 75 tickets |
| `src/` | `app` (shell, routing, providers), `features` (screens), `ui` (tokens, components, brand), `domain`, `engine`, `data`, `config`, `lib` |
| `scripts/` | migration guard, tracking/report, secret scanner, icon generator, headless visual check |
| `.github/workflows/ci.yml`, `.githooks/pre-push`, `vercel.json` | Prepared CI/deploy config — executed only by the owner |
| `supabase/migrations/` | Reviewable SQL migrations (empty until Phase 02; never auto-applied) |
| `tests/` | Vitest tests and SQL fixtures for disposable local databases |

## Local setup
Requirements: Node.js ^22.22.2 or >=24.15 (jsdom 31 for the tests needs it; enforced by `engine-strict`), npm 10+.
```bash
npm ci
npm run dev           # http://localhost:5173
npm run typecheck
npm run lint
npm run verify        # secret scan + migration guard + tracking validation + tests
npm run build         # production build + secret scan of dist/
npm run preview       # serve the build (PWA, offline)
npm run visual-check  # headless Chrome functional check of dist/ (needs Chrome, CHROME_PATH to override)
npm run test:db       # migrations + RLS + sync RPC tests on a DISPOSABLE local PostgreSQL (ILP_TEST_PG)
npm run schema:generate  # regenerate SQL + TS types from src/data/schema/model.ts
npm run report        # regenerate docs/DEVELOPMENT_REPORT.md after editing tracking/tickets.json
```
Optional SQL fixture check on a throwaway local PostgreSQL:
```bash
createdb ilp_tmp
psql -v ON_ERROR_STOP=1 -d ilp_tmp -f tests/fixtures/stub_supabase.sql -f tests/fixtures/valid_pro_migration.sql
dropdb ilp_tmp
```

## Environment
Copy `.env.example` to `.env.local` when the app exists (Phase 01+). Only
`VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are allowed in the frontend.

## Deployment
Not performed by the development agent. See `docs/setup/SETUP_GUIDE_HU.md`.
