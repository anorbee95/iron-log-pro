# Tesztelési stratégia
Automated unit + integration, manual desktop acceptance per ticket. No mandatory E2E or real-iPhone acceptance (risk: actual iOS PWA behavior remains unverified). Do not point automated tests at production; local in-memory/disposable DB fixtures, mocked services as appropriate; RLS integration requires disposable local DB or documented blocker. Each phase run lint, typecheck, unit/integration, build; manual review record actual commands/results, not invented passes. Test failures block phase completion; user requested automatic production deploy, therefore validate before merge/main.
| Suite | Cases |
|---|---|
| Auth | valid/expired/invalid code, no signup, rate-limit, refresh, unauthorized owner, logout/offline |
| DB/RLS | owner CRUD, cross-owner denied, immutable history, same-day edit, private photo path, constraints and atomic finalization |
| Sync | duplicate mutation, LWW old/new, tombstone, offline reload, retries, clock skew and reconnect, failed queue persisted |
| Timer | deadline calculation, expiry, −/+15, early start, supersets, pause, active draft crash |
| Engine | fixtures TRAINING_ENGINE_SPEC, all RIR boundaries, missing/zero, incompatible weight, excluded exercise, conflicts, no auto apply |
| Analytics | correct type and date grouping, direct/indirect separate, missing data, record recalculation, duplicate set/skip, year/cycle compare |
| Backup | schema rejection, ownership, round-trip, partial failure, photo manifest, pre-restore backup |
| UI | dark/light/system, keyboard, reduced motion, narrow viewport, forms, no login link, no popup on first check |
| Privacy | no secrets in bundle, no PII in logs, cache separation, signed/private files and delete |
Definition of done: feature works and manual check recorded; phase tests green; unresolved blocks and optional scopes marked, not faked. Acceptance conditions in backlog.
