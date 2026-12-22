# Data, sync and security architecture (Phase 02)

## Layers
| Layer | Location | Responsibility |
|---|---|---|
| Model | `src/data/schema/model.ts` → `npm run schema:generate` | Single source for SQL tables, RLS, triggers, sync RPC whitelist and TS row types (`types.gen.ts`). `npm run verify` fails if generated files are stale. |
| Local | `src/data/local/db.ts`, `store.ts` | IndexedDB per owner (`ilp-pro:<owner>`), versioned migrations, one store per table + `outbox`, `rejected`, `meta`, `active_draft`. Every write = record + outbox entry in one transaction. |
| Sync | `src/data/sync/engine.ts`, `lww.ts` | Push outbox in order (batches of 100) → pull change log by server cursor. Single-flight, backoff 2 s…5 min with jitter, triggers: start, data change (1.5 s debounce), `online`, app visible, manual. |
| Remote | `src/data/remote/supabase.ts` | supabase-js with publishable key, schema `pro`, RPC `sync_push` / `sync_pull`. |
| Server | `supabase/migrations/*` | Owner allow-list, RLS (select/insert/update; no delete grant), server metadata trigger, change log trigger, same-day session guard, idempotent push, cursor pull, private photo bucket. |

## Record metadata
`id` (UUID v4, client), `owner_id`, `created_at`, `updated_at` (logical edit time), `device_id`, `client_seq`,
`mutation_id` (one per write), `revision` (server), `server_updated_at` (server), `deleted_at` (tombstone).

## Conflict resolution — record-level last-write-wins
Order: `updated_at`, then `device_id` (byte order), then `client_seq`. Identical in `pro.lww_newer` and `src/data/sync/lww.ts`.
- Replay of a known `mutation_id` → `duplicate`, no change.
- Older write than the stored row → `stale`, no change (also prevents resurrection of tombstones).
- Pulled rows are applied locally only if newer; a newer local pending edit is kept and uploaded.

## Clock-skew policy
- Local logical clock is monotonic: `max(device time, last issued + 1 ms, newest remote time seen)`.
- Server rejects `updated_at` more than 10 minutes in the future (`rejected_clock`), so a device with a
  fast clock cannot win every future conflict.
- Residual risk: a device whose clock is *behind* loses conflicts against correct devices for edits made
  close together. Shown to the user only through normal LWW results; documented here.

## Pull visibility
`sync_pull` returns change-log rows ordered by an identity sequence and holds back rows from transactions
that started < 3 s ago, so a slower concurrent commit with a lower sequence is not skipped. Pushes are
short; a push transaction running longer than 3 s while another device pulls is the remaining edge case.
Applying rows is idempotent, so re-pulling is always safe.

## Rejections — never silent loss
`rejected_*` and `conflict_unique` results move the mutation to the local `rejected` store; the record
stays on the device and the status shows "n elutasítva". Transport errors keep the mutation in the outbox.

## Same-day rule for workouts
`sessions`, `session_exercises`, `session_sets`, `session_reviews` may only be written when
`updated_at` (in the session's time zone) falls on the session's `local_date`: no backdating and only
same-day corrections, including offline same-day edits synced later.

## Backup / restore
Versioned JSON envelope (`format`, `schemaVersion`, `appVersion`, `exportedAt`, `ownerId`, `records`,
`photoManifest`). Preview validates JSON, format, version, owner, per-record metadata, duplicate ids and
owner-scoped references before anything is written. Restore: automatic download of the current state,
then ONE IndexedDB transaction replaces all tables (all-or-nothing); restored rows keep their original
metadata and are queued for upload, so the server fills gaps but never loses a newer change from another
device. CSV/XLSX exports (Phase 07) are not restore inputs. No v6 importer.

## Authentication and owner check
Email OTP **code** (`signInWithOtp` with `shouldCreateUser: false`, `verifyOtp` type `email`), no magic
link, no password. After sign-in `pro.whoami()` must return `is_owner = true`, otherwise the session is
signed out. The verified owner id is cached so the app opens offline; if the session expires, data stays
usable locally and uploads wait for a new sign-in. Explicit sign-out warns about pending changes and
deletes the owner's local database.

## Device lock
Optional WebAuthn platform credential with `userVerification: 'required'`. Unlock requires an assertion
for the registered credential with the UV flag set. While locked, the app tree is not rendered. Client-side
only: protects against casual access on this device; it is not an authentication factor for the server.

## Local mode
Without `VITE_SUPABASE_*` the app runs fully offline under owner key `local` with no sync. Data entered in
local mode is not moved automatically into an owner account (export/import across owners is rejected).
