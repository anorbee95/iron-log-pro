# ILP-00-01 — Baseline audit (assumption-based)

Date: 2026-12-21 · Status: Review (revised acceptance awaiting owner confirmation)

## 1. Method
The owner decided (D-11, D-12 in `docs/DECISION_LOG.md`) that:
- no live inventory is performed: GitHub, Vercel and Supabase are not accessed by the agent;
- the existing Supabase project is to be treated as **empty** — the owner will remove all legacy
  content himself;
- the project must be fully buildable and testable without any of these services, with written
  instructions for connecting them later (`docs/setup/SETUP_GUIDE_HU.md`).

Therefore this audit records **assumptions** instead of observed facts. Each assumption has a
verification step in the owner setup checklist.

## 2. Baseline assumptions

| ID | Assumption | Consequence for the build | Verified by |
|---|---|---|---|
| A-01 | The Supabase project contains no tables, functions, policies or buckets that the Pro app depends on. | Migrations create everything from scratch inside schema `pro`. | Owner, setup guide §2 |
| A-02 | No v6 data and no v6 source code is used. | No import code, no compatibility layer. | Owner decision 9.21–23 + D-11 |
| A-03 | Exactly one Supabase Auth user (the owner) will exist; its UUID is unknown until it is created. | Owner UUID is never hard-coded; it is inserted into `pro.owner_access` by the owner after the migrations. | Owner, setup guide §4 |
| A-04 | Supabase plan: Free. | Limits in `COST_AND_DEPENDENCIES.md` are binding design constraints. | Owner |
| A-05 | The project may be new or pre-existing. If it was created **before 2026-06-03**, keeping it (and only deleting its contents) preserves the ability to edit Auth e-mail templates without custom SMTP. | See blocker B-01 in `COST_AND_DEPENDENCIES.md`. | Owner, setup guide §1 |
| A-06 | GitHub: private repository on GitHub Free, created by the owner. Vercel: Hobby plan, personal non-commercial use. | CI and deploy config are written but never run by the agent. | Owner, setup guide §6–7 |
| A-07 | No existing PWA service worker shares the new app's origin, or the owner accepts a one-time reinstall. | Cache names are namespaced (`ilp-pro-…`); setup guide covers unregistering an old SW. | Owner, setup guide §7 |

## 3. Pro namespace (approved: separate schema)
- Schema: `pro`. Table names follow DATABASE_SCHEMA.md **without** the `pro_` prefix
  (`pro.sessions`, `pro.session_sets`, …) — the schema already provides the namespace (D-13).
- Exposed to the Data API by adding `pro` to *Exposed schemas* plus explicit `GRANT`s to
  `authenticated` only (no grants to `anon`).
- Private Storage bucket: `pro-photos`, path convention `{owner_id}/{yyyy}/{photo_id}.webp`.
- Helper objects (owner check, sync RPCs) live in `pro` as `security definer` functions with a
  fixed `search_path`.
- Nothing outside `pro`, the `pro-photos` bucket row and `storage.objects` policies is created.
  Enforced automatically by `scripts/check-migrations.mjs` (see ILP-00-02).

## 4. Acceptance criteria — evidence

| Criterion (original) | Result |
|---|---|
| Repo és projekt azonosítva | **Not performed** by owner decision; replaced by owner checklist (setup guide §1). Requires owner confirmation of this revision → status Review. |
| Meglévő adat és táblák érintetlenek | Met: the agent made no connection to any external service in Phase 00. |
| Üres Pro névtér terve jóváhagyható | Met: §3 above, approved direction (separate schema) from owner. |
