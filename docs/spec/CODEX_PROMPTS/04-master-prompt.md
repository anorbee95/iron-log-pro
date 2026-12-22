# Phase 04: Program editor

Act as the implementation agent for Iron Log Pro. Read AGENTS.md, MASTER_SPEC.md, PRODUCT_DECISIONS.md, TECHNICAL_ARCHITECTURE.md, DATABASE_SCHEMA.md, TRAINING_ENGINE_SPEC.md, DESIGN_SYSTEM.md, MIGRATION_PLAN.md, TESTING_STRATEGY.md, DEVELOPMENT_ROADMAP.md and TICKET_BACKLOG.md. The Hungarian requirements in these files are binding; all user-facing UI must be Hungarian. Use English source identifiers and technical reporting.

## Goal
Implement profiles, personal targets, one active program and archived programs, only Upper/Lower builtin template, free split, per-set targets, warmup/work, paired supersets, snapshot versioning, fixed/sequential scheduling, spontaneous plans and validation/time estimates.

## Scope
Implement or investigate only the following tickets in order. Resolve each ID in TICKET_BACKLOG.md and use its exact scope, dependency and acceptance criteria. Do not start a later phase.
- ILP-04-01 (P1) – dependency: ILP-03-07
- ILP-04-02 (P1) – dependency: ILP-04-01
- ILP-04-03 (P1) – dependency: ILP-04-02
- ILP-04-04 (P1) – dependency: ILP-04-03
- ILP-04-05 (P1) – dependency: ILP-04-04
- ILP-04-06 (P1) – dependency: ILP-04-05
- ILP-04-07 (P1) – dependency: ILP-04-06

## Execution
1. Inspect the repository; confirm prerequisites and report blockers before making changes.
2. Follow the domain boundaries and test strategy. Preserve existing behavior and use local disposable test fixtures only.
3. Do not expose secret or service-role credentials; do not delete legacy data or import v6. No public signups, external AI or paid services. Verify current official platform documentation when relevant.
4. Implement small reviewable changes and record actual evidence for each acceptance criterion. Run lint, typecheck, unit/integration tests and build when applicable. Manually verify desktop behavior; do not claim real iPhone testing.
5. Update ticket status only when the feature works and manual verification is recorded. Do not push an unverified main commit; auto-deployment is intended for validated changes only. Do not execute destructive SQL or change auth/hosting without review.
6. Summarize changed files, commands and actual results, migration or configuration steps, remaining risks and blockers. Stop after the phase; request approval before moving to the next phase.
