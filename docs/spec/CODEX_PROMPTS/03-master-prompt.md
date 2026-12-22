# Phase 03: Exercise catalog and equipment

Act as the implementation agent for Iron Log Pro. Read AGENTS.md, MASTER_SPEC.md, PRODUCT_DECISIONS.md, TECHNICAL_ARCHITECTURE.md, DATABASE_SCHEMA.md, TRAINING_ENGINE_SPEC.md, DESIGN_SYSTEM.md, MIGRATION_PLAN.md, TESTING_STRATEGY.md, DEVELOPMENT_ROADMAP.md and TICKET_BACKLOG.md. The Hungarian requirements in these files are binding; all user-facing UI must be Hungarian. Use English source identifiers and technical reporting.

## Goal
Create 100–150 verified Hungarian exercises with licensed/original media, custom entries, preferences, variants, filters, one equipment profile, achievable weight calculation and ranked compatible substitutions.

## Scope
Implement or investigate only the following tickets in order. Resolve each ID in TICKET_BACKLOG.md and use its exact scope, dependency and acceptance criteria. Do not start a later phase.
- ILP-03-01 (P1) – dependency: ILP-02-07
- ILP-03-02 (P1) – dependency: ILP-03-01
- ILP-03-03 (P1) – dependency: ILP-03-02
- ILP-03-04 (P1) – dependency: ILP-03-03
- ILP-03-05 (P1) – dependency: ILP-03-04
- ILP-03-06 (P1) – dependency: ILP-03-05
- ILP-03-07 (P1) – dependency: ILP-03-06

## Execution
1. Inspect the repository; confirm prerequisites and report blockers before making changes.
2. Follow the domain boundaries and test strategy. Preserve existing behavior and use local disposable test fixtures only.
3. Do not expose secret or service-role credentials; do not delete legacy data or import v6. No public signups, external AI or paid services. Verify current official platform documentation when relevant.
4. Implement small reviewable changes and record actual evidence for each acceptance criterion. Run lint, typecheck, unit/integration tests and build when applicable. Manually verify desktop behavior; do not claim real iPhone testing.
5. Update ticket status only when the feature works and manual verification is recorded. Do not push an unverified main commit; auto-deployment is intended for validated changes only. Do not execute destructive SQL or change auth/hosting without review.
6. Summarize changed files, commands and actual results, migration or configuration steps, remaining risks and blockers. Stop after the phase; request approval before moving to the next phase.
