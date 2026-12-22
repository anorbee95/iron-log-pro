# Decision & contradiction log

Rule: the latest explicit owner decision wins over earlier specification text. Entries are never
deleted; superseded entries are marked.

## Owner decisions (2026-12-21, Phase 00 kickoff)
| ID | Decision | Supersedes |
|---|---|---|
| D-11 | Treat the Supabase project as **empty**; the owner will delete all legacy content himself. Legacy preservation is no longer a constraint for the app (the agent still never touches the project). | MIGRATION_PLAN §1–2 "keep old data untouched", PRODUCT_DECISIONS 9.21–23 (preservation part) |
| D-12 | No live audit. The agent never accesses GitHub, Vercel or Supabase; the project must be complete without them, with written connection and migration instructions (`docs/setup/SETUP_GUIDE_HU.md`). | CODEX_PROMPTS/00 goal "inventory … hosting and Supabase" |
| D-13 | Pro data lives in a **separate schema `pro`**; table names inside it drop the `pro_` prefix. | DATABASE_SCHEMA "pro_ prefix" |
| D-15 | Work continues phase after phase without waiting; the agent stops only when an owner approval is genuinely required. Each phase still ends with a full ZIP and report. (owner, 2026-12-21) | Master prompt §11 "do not begin the next phase until approved" |
| D-16 | Exercise media: original drawn pictograms per movement pattern; no third-party images. (owner, 2026-12-21) | ILP-03-02 open media source |
| D-17 | Final logo: Pulse barbell; app icon set generated from it. (owner, 2026-12-21) | ILP-01-02 pending choice |
| D-18 | B-01 resolved: keep the existing Supabase project (created before 2026-06-03) and only delete its contents, so the OTP e-mail template stays editable without custom SMTP. (owner, 2026-12-21) | C-11 |
| D-14 | A ticket may be marked **Completed** after the agent's own recorded manual verification (headless Chrome desktop/responsive check, or document/CLI check for non-UI tickets). | TESTING_STRATEGY "desktop acceptance per user" |

## Contradictions
| ID | Conflict | Resolution | Status |
|---|---|---|---|
| C-01 | Spec: private GitHub repo, CI, automatic Vercel deploy from `main` (MASTER_SPEC §9, AGENTS, ILP-01-01, ILP-11-01) vs master prompt: no GitHub/Vercel. | CI/deploy config written locally, never executed; owner runs it. | Resolved |
| C-02 | ILP-00-01 needs a live inventory vs no-access restriction. | D-11, D-12: assumption-based baseline; owner checklist replaces identification. | Resolved (ILP-00-01 in Review) |
| C-03 | MIGRATION_PLAN §2 (add tables, configure OTP, disable sign-up) vs "do not modify production". | Agent delivers migration files + setup guide; owner applies. | Resolved |
| C-04 | Separate schema vs `pro_` prefix. | D-13. | Resolved |
| C-05 | Hungarian ticket statuses vs English status enum. | English enum in `tracking/tickets.json`; Tervezett→Planned, Halasztott→Deferred; spec files untouched. | Resolved |
| C-06 | Who performs the manual verification required for Completed. | D-14. | Resolved |
| C-07 | Phase 00 "read-only except documentation" vs per-phase typecheck/lint/build + full ZIP. | Phase 00 ships docs, tracking and guard scripts with their tests; typecheck/lint/build reported as "not applicable" (no application code yet). | Resolved |
| C-08 | RLS integration tests need a disposable DB; Supabase local stack needs Docker, which is unavailable. | Local PostgreSQL 16 + `tests/fixtures/stub_supabase.sql`; fidelity gap documented. | Resolved |
| C-09 | Roadmap Phase 11 "Élesítés" vs master prompt "Final Verification and Deployment Preparation". | Preparation + runbook; owner performs go-live. | Resolved |
| C-10 | PRODUCT_DECISIONS.md is a summary; decision refs point to a conversation not in the package. | MASTER_SPEC + PRODUCT_DECISIONS + backlog are the complete source; gaps are raised with the owner, never guessed. | Resolved |
| C-11 | Spec requires an OTP *code* e-mail; on Supabase Free, new projects (after 2026-06-03) cannot edit templates without custom SMTP, and the built-in sender allows 2 e-mails/hour to team addresses only. | D-18: existing project kept. Residual: 2 e-mails/hour, team addresses only. | Resolved |
| C-12 | "Deploy main only after validation" vs GitHub Free private repos lacking branch protection. | R-02: `npm run verify` before push (optional pre-push hook); GitHub Pro only with approval. | Open — owner acknowledgement |

## Engineering decisions (Phase 01)
| ID | Decision | Reason |
|---|---|---|
| E-01 | TypeScript pinned to 6.0.3. | typescript-eslint 8.77 supports TypeScript < 6.1 (R-03). |
| E-02 | shadcn/ui components authored locally in shadcn structure (`components.json`, `src/ui/components`). | The shadcn registry host is not reachable from the workspace; components remain CLI-compatible for the owner. |
| E-03 | Archivo variable font bundled from npm (`@fontsource-variable/archivo`, width axis); only latin + latin-ext precached. | Offline-first, no third-party font requests (privacy), Hungarian glyphs. |
| E-04 | Phase 01 appearance preferences in localStorage (`ilp.prefs.v1`); Phase 02 adds IndexedDB + sync while keeping the localStorage mirror for pre-paint. | Avoid theme flash before the app boots. |
| E-05 | Service worker via injectManifest; no runtime caching; update activated only by user action. | Never cache authenticated API responses; never interrupt an active workout. |

## Engineering decisions (Phase 02)
| ID | Decision | Reason |
|---|---|---|
| E-06 | Data model defined once in `model.ts`; SQL migrations and TS types are generated and checked in `verify`. | 33 tables: avoids drift between client, server and docs. |
| E-07 | Seed exercise catalog ships with the app; `pro.exercises` holds only custom exercises; references use `exercise_ref` text (seed id or custom UUID). | DATABASE_SCHEMA allows a bundled seed; avoids an owner-less table in an owner-only schema. |
| E-08 | Generic `sync_push` with record-level LWW, idempotency registry and per-mutation error isolation; `sync_pull` from a server change log with a 3 s visibility hold. | TECHNICAL_ARCHITECTURE sync requirements; see docs/architecture/SYNC.md. |
| E-09 | Restore keeps original sync metadata and re-queues rows (gap fill, never overwrites newer server data). | A restore must not silently destroy newer changes from another device; also satisfies the same-day workout rule. |
| E-10 | Local mode (`ilp-pro:local`) when Supabase is not configured. | Owner requirement: project runs without external services (D-12). |
| E-11 | Device lock = WebAuthn platform authenticator with required user verification, client-side gate only. | ILP-02-03 "only real authentication, no fake biometrics"; unsupported → clearly disabled. |
| E-12 | No physical deletes from the client: no DELETE grant, tombstones only; photo files are the one exception (storage delete policy). | Sync correctness (no resurrection) and audit-friendly history. |

## Engineering decisions (Phase 03)
| ID | Decision | Reason |
|---|---|---|
| E-13 | Plates carry a fit (`supported_modes`: bar / dumbbell / both); calculators use only fitting plates. | Olympic plates do not fit dumbbell handles; found by a failing test. |
| E-14 | 132-exercise seed is bundled in the app with stable ids; custom exercises sync via `pro.exercises`. | Offline catalog, no owner-less server rows (E-07). |
| E-15 | Preference writes per exercise are serialised and re-read the stored row. | Rapid taps created duplicate rows that the server would reject (unique per owner + exercise). |
| E-16 | "Large jump" = the real achievable step exceeds the configured increment; shown with kg and %. | TRAINING_ENGINE_SPEC §2; threshold is an engineering assumption to validate. |

## Engineering decisions (Phase 04)
| ID | Decision | Reason |
|---|---|---|
| E-17 | The editor works on a JSON plan configuration; every save writes a NEW immutable `program_versions` row plus relational day/exercise/set rows with fresh ids, in one IndexedDB transaction. | ILP-04-05 immutability; sessions reference the exact version they used. |
| E-18 | Immediate undo = a new version restoring the previous configuration (history stays linear, nothing deleted). | ILP-04-05 "undo csak közvetlenül", no physical deletes (E-12). |
| E-19 | `scheduled_occurrences.cycle_week_id` relaxed to nullable (additive migration 20261221130000); sequence scheduling uses the day ordinal, which is stable across versions. | A plan can run without a mesocycle (Phase 05 adds cycles). |
| E-20 | Profile gets `avoid_patterns`; avoided patterns are flagged by the plan check and passed to the generator context. | ILP-04-01 "korlátozás eljut a generátorba" without medical interpretation. |
| E-21 | Time estimate and plan-check thresholds (set durations, 1.5 push/pull ratio, ≥6 sets on consecutive days, never below 2 sets when shortening) are engineering assumptions shown as such in the UI. | TRAINING_ENGINE_SPEC: defaults need validation. |
| E-22 | Migration guard allows `DROP NOT NULL` / `DROP DEFAULT` (no data removed); all other DROP forms stay blocked. | Needed for E-19; covered by tests. |

## Engineering decisions (Phase 05)
| ID | Decision | Reason |
|---|---|---|
| E-23 | Engine modules in `src/engine/` are pure and deterministic; every output is a `Recommendation` with kind, severity, confidence, source ids, Hungarian reason, before/after, rule version, fingerprint and `requiresApproval: true`. | TRAINING_ENGINE_SPEC contract; nothing auto-applies. |
| E-24 | Method profiles: 4 presets (rule version 1.0.0) + one custom profile whose rule version is bumped on every save (`custom-N`); stored recommendations keep their own version. | ILP-05-06 "szabálymódosítás nem ír régi ajánlást". |
| E-25 | Return-after-break reductions (14/28/56 days → −10/−20/−30 %), large-jump rule, stagnation (3 sessions; 2 = preliminary), reduction 5 %, deload factors, generator split rules are ENGINEERING ASSUMPTIONS to validate with real logs. | Spec: defaults need validation before release. |
| E-26 | Cycle week advances only when all planned days of the week are resolved (completed/skipped); skips are attached to the current cycle week only while the cycle is active (not paused). | ILP-05-01 and spec fixture (3 completed + 1 skipped → 100 % resolved, 75 % completed). |
| E-27 | Generator is deterministic (scored candidates, id tie-break, A/B rotation), excludes excluded/incompatible/avoided/too-difficult exercises, and explains every compromise; output is saved only as a draft plan. | ILP-05-07. |

## Engineering decisions (Phase 06)
| ID | Decision | Reason |
|---|---|---|
| E-28 | Warmups: exercise-specific count (barbell heavy compound ≥ 60 kg → 3, ≥ 30 kg → 2, else 1; machine/cable/dumbbell ≥ 20 kg → 1; bodyweight 0) with 40/60/80 % ramps and 8/5/3/2 reps, rounded DOWN to achievable loads and always below the work weight. Plan `warmupSets` > 0 pre-adds them; otherwise a one-tap suggestion. ENGINEERING ASSUMPTION. | Spec 4.6–10: no general routine, compatible plates, skippable. |
| E-29 | `session_sets.rest_seconds` = rest AFTER that set, recorded only when the next set is explicitly started ("Stop" on the rest bar or "Kezdés" on a set). Without an explicit start it stays null (unknown) and the summary counts it as unknown. | Spec 4.28/5.6: an unknown rest is never shown as zero or guessed. |
| E-30 | The active workout lives only in the local `active_draft` store (never in the outbox). Finishing writes occurrence → session → exercises → sets → review AND deletes the draft in ONE IndexedDB transaction; ids come from the draft (child ids derived deterministically), so a retry cannot create a second workout. | Spec 4.32, 9.19; ILP-06-07 "kész edzés egyszer kerül felhőbe". |
| E-31 | Rest timer is an absolute deadline (epoch ms) in the draft; −15 below now ends it; no audio/vibration API is used. Default rest comes from the plan (default 150 s), per-workout override allowed. | Spec 4.25–29. |
| E-32 | Volume = Σ entered load × reps of completed work sets (dumbbell/kettlebell per implement; bodyweight and assisted excluded). Records need earlier history of the same exercise. The post-workout "next time" progression is display-only (approval flow is Phase 09). | Spec 4.33–35, 5.17. |
| E-33 | Permanent swap during a workout = a new plan version the user explicitly ticked; the running workout keeps its plan snapshot. One-off swap stores `substitute_of`. | Spec 2.x alternatives "egyszeri/végleges csere". |

## Engineering decisions (Phase 07)
| ID | Decision | Reason |
|---|---|---|
| E-34 | Plan completion = completed / (completed + skipped) resolved planned days with a scheduled date in the period; spontaneous workouts are never in it; with no resolved day the value is null ("–"), not 0 %. Unresolved past days are not guessed as missed. | Spec 5.1–6, ILP-07-01 "null denominator nem százalék". |
| E-35 | Muscle volume: 16 simple groups incl. the three deltoid heads; direct sets only for the primary muscle; indirect = 0.5 × set for each secondary group, shown separately and never added. Planned weekly sets count every plan day once per week. ENGINEERING ASSUMPTION. | Spec 2.25, 5.18–24. |
| E-36 | Statistics and records are always derived from stored sets (nothing cached), so same-day corrections recompute them. Records use completed, non-failed work sets; the first value in a scope (all-time / year / cycle) is a baseline. | ILP-07-03. |
| E-37 | e1RM = Epley on 2–10 rep, non-failed sets, always labelled as an estimate and drawn dashed; relative strength uses the latest bodyweight on or before the date and is absent without one. Optional trend = centred 3-point moving average, only with ≥ 3 measured points. One chart point per calendar date. | Spec 5.7–13, no invented trends. |
| E-38 | Export: one row per set; CSV (semicolon, decimal comma, UTF-8 BOM) and XLSX carry identical rows; XLSX produced by an in-repo minimal writer (stored ZIP, inline strings) — no new dependency; verified with openpyxl and `unzip -t`. Chart colours: dataviz reference slots validated for the app surfaces (dark: all pass; light: contrast WARN → legend + table view always provided). | Spec 5.31–33; no paid or new third-party service. |

## Engineering decisions (Phase 08)
| ID | Decision | Reason |
|---|---|---|
| E-39 | Recovery check-in only in the workout start flow (workout days); unanswered = unknown, not bad; ≥ 2 weak signals (energy/sleep quality/mood/wellbeing ≤ 2, fatigue/soreness/stress ≥ 4, sleep < 6 h) show a SUGGESTION of a lighter day that the user accepts with a tap. ENGINEERING ASSUMPTION. | Spec 6.x, ILP-08-05. |
| E-40 | Bodyweight: one entry per date (a re-entry corrects it), future dates refused; 7-day average = mean of real entries in the 7 days ending on a date, shown only with ≥ 3 entries; no interpolation, no BMI, no prescription. Weekly weigh-in reminder is in-app only (preferences.reminder_settings.weightWeekday). | ILP-08-01. |
| E-41 | Measurements: five fixed circumferences required for a saved measurement; partial input stays a local draft (active_draft 'measurement'); fat % and muscle kg are labelled as the device's estimate and drawn dashed. | ILP-08-02. |
| E-42 | Photos: decoded with EXIF orientation, longest edge ≤ 1600 px, re-encoded to WebP (JPEG fallback) which drops metadata; stored first in local IndexedDB store `photo_blobs` (local DB v2), uploaded to the private bucket `pro-photos` under `{uid}/{photoId}.webp` after record sync; displayed from the local copy or a 300 s signed URL; deleting removes row, local copy and stored file, never measurements. Photo files are not part of the JSON backup. | ILP-08-03/04, no public URLs. |
| E-43 | Migration 7 (additive): `profiles.weight_milestones jsonb`, `interruptions.kind` with check constraint. | ILP-08-01, 08-06. |
| E-44 | Nutrition: amounts in the food's serving unit (factor = amount / serving size); meal templates store per-item nutrient snapshots; entries store their own snapshot so editing a food never rewrites history; targets apply from their effective date; deviation text is neutral. No external food database. | ILP-08-07. |

## Engineering decisions (Phase 09)
| ID | Decision | Reason |
|---|---|---|
| E-45 | Iron Coach advice is generated live by a pure rule engine (`src/engine/coach.ts`, rule version 1.0.0) and is not stored until the user decides; a decision row stores the advice content unchanged plus the status. Priority: safety > recovery > data quality > progress > volume > schedule > cycle; a higher one suppresses conflicting lower advice and lists it under "Részletek". | TRAINING_ENGINE_SPEC §7, ILP-09-01/02. |
| E-46 | Plan changes only on acceptance, as a new plan version; undo is available while that version is still current (restores the previous configuration as a further version). Dismissed/accepted/undone fingerprints are hidden until the fingerprint changes (new relevant session data); deferred ones return on their date. Visible history = accepted only; dismissals only in the developer log. | ILP-09-02. |
| E-47 | Recognitions (ENGINEERING ASSUMPTIONS): time-limit advice only when ≥ 2 of the last 3 sessions of a day exceeded it; skipped exercise when missing in ≥ 2 of the last 3; order trend only with the same differing order in the last 3; rest deviation > 30 % over ≥ 6 measured rests; data-quality advice when > 50 % of ≥ 6 recent work sets lack RIR; volume vs the user's own targets over the last 4 weeks; next-set hint −5 % (RIR ≥ 2 below target or failed) / +1 increment (RIR ≥ 3 above); with no equipment recorded one setup hint replaces per-exercise incompatibility warnings. | ILP-09-03. |
| E-48 | Coach switch off stops all new advice (including in-workout hints and start-screen weight suggestions); history stays. Simulator shows plan metrics only (sets, frequency, estimated time, average target RIR), labelled as not a biological prediction. | ILP-09-04. |
| E-49 | Knowledge base: 11 short Hungarian articles bundled offline, each separating literature (with verified citations: Zourdos 2016, Helms 2016, Schoenfeld 2016/2017, ACSM 2009, Grgic 2017, Singer 2024, Bell 2023, LeSuer 1997) from the app's own engineering defaults; no medical advice. | ILP-09-05. |

## Engineering decisions (Phase 10)
| ID | Decision | Reason |
|---|---|---|
| E-50 | Home cards: fixed catalogue (next workout, quick log, week, cycle, weekly stats, recovery, Iron Coach, bodyweight, milestones & records); "Következő edzés" is always first and cannot be hidden; order and visibility are stored in the SYNCED preferences row (`dashboard_order`, `hidden_cards`). No welcome/filler card. | ILP-10-01, spec 8.x. |
| E-51 | Quick log: home card + header "+" sheet on every page; weight (today) and water (+250/+500 ml) are saved inside the sheet, workout/meal/activity open their pages (activity/log tabs via `?tab=`). Every main log ≤ 2 taps. | ILP-10-02. |
| E-52 | Settings split into categories with a local "advanced" switch (rules, developer log, logo comparison). First-steps guide is three links on the home page, skippable; skipping only sets a local flag and writes no records (verified by test). No e-mail link or project-key fields. | ILP-10-03. |
| E-53 | Inbox: notifications are derived from data with a stable key (records of the last 14 days, reached weight milestones, weekly Iron Coach summary, pre-workout Iron Coach on a planned weekday, weekly weigh-in) and stored once; per-kind switches in Settings; duplicates across devices are collapsed by key. Optional system notifications (opt-in, `silent: true`) are shown via the service worker only while the app runs or is opened — scheduled background push would need a server-side sender and is NOT implemented (documented limitation). Permission denied leaves the app fully usable. | ILP-10-04. |
| E-54 | Motion: short CSS state animations (set tick pop, record celebration, ring) that never capture input and collapse under reduced motion; visual-check asserts ≥ 16 px input font, visible keyboard focus and 44 px touch targets on every route. | ILP-10-05. |

## Engineering decisions (Phase 11)
| ID | Decision | Reason |
|---|---|---|
| E-55 | Go-live is performed by the owner (D-11): the agent never touched GitHub, Vercel or Supabase. Deliverables: `docs/setup/ELESITES_HU.md` (order Supabase → GitHub → Vercel, manual live checklist, cutover, rollback, costs) and `supabase/checks/live_readonly_checks.sql` (SELECT-only; executed against the disposable DB in `test:db`, which also asserts that every statement is a SELECT). | ILP-11-01..03. |
| E-56 | CI = two jobs: `verify` (typecheck, lint, tests, build) and `database` (postgres:16 service container, migration guard, DB tests). No production secrets in CI. GitHub Free private repos have no branch protection, so the local `.githooks/pre-push` gate is the documented "hibás CI nem kerül mainre" mechanism. Vercel env vars only for Production, so Preview deployments run in local mode and never reach production data. | ILP-11-01. |
| E-57 | Error logging stays on the device: `src/lib/diagnostics.ts` keeps max 30 redacted entries (JWTs, publishable/secret keys, tokens, e-mails, Bearer values, 6-digit codes removed; 300-char cap) in localStorage, viewable/copyable/clearable under Adatkezelés → Hibanapló. No external error service (no personal data leaves the device). | ILP-11-04, master prompt privacy rules. |
| E-58 | Version 1.0.0. Phase 12: decision document `docs/feasibility/APPLE_HU.md`; recommended free path = Shortcuts file export → in-app import (not implemented, needs approval); Watch/widget require a native app (99 USD/yr for stable install) → ILP-12-02 Blocked pending owner approval. | ILP-12-01/02 acceptance criteria. |
| E-59 | Windows/Node compatibility (owner report 2026-12-22, Node 22.14 on Windows): `generate-schema.mjs` loads `model.ts` through the TypeScript compiler (no reliance on Node's type stripping); Node requirement pinned to `^22.22.2 \|\| >=24.15.0` (jsdom 31 needs it) and enforced by `engine-strict`; `test:db` is a cross-platform Node runner; generated-file checks ignore CRLF and `.gitattributes` keeps LF. | Owner's failed `verify` on Windows. |
