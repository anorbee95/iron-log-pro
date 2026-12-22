# Development report

_Generated from `tracking/tickets.json` by `npm run report`. Do not edit by hand._

## Status overview

| Planned | In Progress | Testing | Review | Completed | Blocked | Deferred | Total |
|---|---|---|---|---|---|---|---|
| 0 | 0 | 0 | 3 | 71 | 1 | 0 | 75 |

## Phases

| Phase | Tickets | Completed | Review | Open |
|---|---|---|---|---|
| 00 | 3 | 3 | 0 | 0 |
| 01 | 4 | 4 | 0 | 0 |
| 02 | 7 | 7 | 0 | 0 |
| 03 | 7 | 7 | 0 | 0 |
| 04 | 7 | 7 | 0 | 0 |
| 05 | 8 | 8 | 0 | 0 |
| 06 | 8 | 8 | 0 | 0 |
| 07 | 6 | 6 | 0 | 0 |
| 08 | 9 | 9 | 0 | 0 |
| 09 | 5 | 5 | 0 | 0 |
| 10 | 5 | 5 | 0 | 0 |
| 11 | 4 | 1 | 3 | 0 |
| 12 | 2 | 1 | 0 | 1 |

## Phase 00

### ILP-00-01 — Audit és baseline

- **Status:** Completed · **Priority:** P0 · **Depends on:** — · **Decisions:** 9.1,4,21–23,36–39
- **Description:** Leltározd a v6 forrását, Supabase táblákat, policy-kat, auth és hosting konfigurációt; dokumentáld az eltéréseket, ne módosíts.
- **Acceptance:** Repo és projekt azonosítva; meglévő adat és táblák érintetlenek; üres Pro névtér terve jóváhagyható.
- **Implementation:** Assumption-based baseline per owner decisions D-11/D-12 (no live access; Supabase treated as empty). Pro namespace plan: separate schema `pro`, private bucket `pro-photos`. See docs/phase-00/BASELINE_AUDIT.md.
- **Tests:** No automated test applicable (documentation ticket).
- **Manual verification:** 2026-12-21 agent: document review against MASTER_SPEC §9, DATABASE_SCHEMA, MIGRATION_PLAN; no external connection made. Owner approved the revised acceptance criterion on 2026-12-21.
- **Known limitations:** Criterion "Repo és projekt azonosítva" not performed by owner decision; replaced by owner setup checklist.

### ILP-00-02 — Tiszta indulás és cutover terv

- **Status:** Completed · **Priority:** P0 · **Depends on:** ILP-00-01 · **Decisions:** 9.21–25
- **Description:** Tervezd meg a régi fiók megtartását új üres Pro táblákkal; ne importálj v6 adatot; rollback útvonal.
- **Acceptance:** Nincs DROP/TRUNCATE; kézi export útmutató elkészült; új app nem olvassa a régi naplókat.
- **Implementation:** Clean-start/cutover/rollback plan and manual export guide (docs/phase-00/CLEAN_START_AND_CUTOVER.md). Automated migration guard scripts/check-migrations.mjs (no DROP/TRUNCATE/DELETE/RENAME, no anon grants, pro-only DDL and writes, no legacy reads) wired into npm run verify.
- **Tests:** npx vitest run: 1 file, 17 tests passed (2026-12-21). Valid fixture migration applied cleanly to disposable local PostgreSQL 16 with stub auth/storage schema.
- **Manual verification:** 2026-12-21 agent: CLI run on empty migrations dir (exit 0) and on a bad sample (2 issues reported, exit 1).
- **Known limitations:** Regex-based static guard, not a full SQL parser; unqualified object names inside function bodies are not resolved. Stub auth schema is not identical to Supabase.

### ILP-00-03 — Költség és függőségek ellenőrzése

- **Status:** Completed · **Priority:** P0 · **Depends on:** ILP-00-02 · **Decisions:** 9.34–39
- **Description:** Vizsgáld meg az ingyenes Supabase/Vercel/GitHub feltételeket, OTP limitet és képtárhelyet; dokumentáld a blokkoló korlátokat.
- **Acceptance:** Aktuális dokumentáció alapján ellenőrzött; nincs fizetős szolgáltatás jóváhagyás nélkül.
- **Implementation:** Free-tier limits of Supabase, Vercel and GitHub checked against official docs on 2026-12-21; npm dependency versions and licenses listed (docs/phase-00/COST_AND_DEPENDENCIES.md).
- **Tests:** No automated test applicable (research ticket).
- **Manual verification:** 2026-12-21 agent: each limit traced to an official source URL listed in the document.
- **Known limitations:** Provider terms change; re-check in Phase 11.
- **Outstanding:** Owner decisions needed before Phase 02: B-01 custom SMTP / keep existing project; R-01 optional keep-alive; R-02 GitHub Free without branch protection accepted?

## Phase 01

### ILP-01-01 — React/TS/Vite projektváz

- **Status:** Completed · **Priority:** P0 · **Depends on:** ILP-00-03 · **Decisions:** 9.2,3,5,43–46
- **Description:** Privát repo, strict TypeScript, Tailwind, shadcn/ui, domainmodulok, Vitest, lint, build és CI.
- **Acceptance:** Tiszta checkoutból telepítés és build működik; unit/integrációs tesztek futnak; titokellenőrzés aktív.
- **Implementation:** Vite 8 + React 19 + strict TypeScript 6.0 (noUncheckedIndexedAccess, exactOptionalPropertyTypes), Tailwind 4, shadcn-structured components (components.json; registry unreachable from workspace, components authored locally), domain/engine/data folder boundaries, Vitest + Testing Library, ESLint (typescript-eslint strict, react-hooks), env validation that rejects secret keys, secret scanner on source and built bundle, CI workflow and opt-in pre-push hook (prepared, not executed).
- **Tests:** Clean `npm ci` (613 packages) → typecheck OK, lint OK (0 warnings), verify: secrets clean (37 files), tracking valid, Vitest 8 files / 74 tests passed; `npm run build` OK, bundle secret scan clean (6 files). 2026-12-21.
- **Manual verification:** 2026-12-21 agent: clean checkout install/build repeated from the phase ZIP; deliberately introduced type error was reported by `tsc -b`.
- **Known limitations:** TypeScript pinned to 6.0.3 because typescript-eslint 8.77 supports <6.1 (R-03). Main bundle 463 kB (146 kB gzip); route-level code splitting planned in ILP-10-05.
- **Outstanding:** C-01: owner creates the private GitHub repo; CI runs only after push. R-02 branch protection unavailable on GitHub Free.

### ILP-01-02 — Arculati alapok és logókoncepció

- **Status:** Completed · **Priority:** P0 · **Depends on:** ILP-01-01 · **Decisions:** 8.1–6,21–24
- **Description:** Iron Log Pro, grafit/lime, három eltérő logó/ikon koncepció jóváhagyásra; sötét/világos/rendszer téma, előre definiált akcentusok.
- **Acceptance:** Mindhárom téma olvasható; akcentus mentődik; végleges ikon csak választás után; reduced-motion támogatás.
- **Implementation:** Design tokens (graphite/lime) for dark and light, system theme following prefers-color-scheme live, four predefined accents with separate light-theme ink colours for contrast, Archivo variable font bundled locally (width axis for condensed display numerals), pre-paint theme script, motion preference (system/reduced/full) with global reduced-motion CSS, three original logo concepts (IL monogram, pulse barbell, plate + log line) selectable in Settings; neutral provisional PWA icon.
- **Tests:** Unit tests: preferences load/save/fallback/failed-write, theme resolution, root attributes; settings integration test saves theme, accent, motion and logo choice. Headless Chrome: dark and light applied on 28/28 route views each run, reduced-motion emulation collapses transitions, font loaded 28/28.
- **Manual verification:** 2026-12-21 agent: reviewed screenshots (iPhone 16 Plus 430×932 and 1440×900, dark/light). Found and fixed: logo marks inheriting light theme colours, low-contrast lime indicator in light theme (now accent-ink), truncated accent labels on mobile (2×2 grid).
- **Known limitations:** Light-theme contrast was checked visually and by token choice, not by an automated WCAG audit.
- **Outstanding:** Owner chooses one logo concept; the final app icon set is generated only after that choice.

### ILP-01-03 — Mobil és desktop alkalmazáskeret

- **Status:** Completed · **Priority:** P0 · **Depends on:** ILP-01-02 · **Decisions:** 8.7,19–22,31–32
- **Description:** Öt alsó mobil menü; desktop többoszlopos keret, azonos funkciók; magyar UI, metrikus egység.
- **Acceptance:** Mobilon nincs vízszintes görgetés; desktopon navigálható; minden útvonal elérhető.
- **Implementation:** App shell: fixed five-tab bottom navigation (Kezdőlap, Edzés, Edzésterv, Fejlődés, Továbbiak) with safe-area padding below 1024 px; desktop navigation rail with the same destinations plus Továbbiak quick links; skip link; every Továbbiak destination routed; honest Hungarian placeholders naming the delivering phase; Hungarian 404; home page with real date and week strip and explicit empty states (no invented data); Hungarian number/date/duration formatting and decimal-comma parsing utilities.
- **Tests:** Vitest: navigation order, active tab aria-current, all 12 routes render a heading, 404, no invented data on home; format utils (decimal comma, Budapest local date across midnight/DST, Monday-first week, parse rejects invalid input). Headless Chrome: 0 px horizontal overflow on 28/28 route views, 5 primary links on 28/28, touch targets ≥ 44 px on mobile 14/14, no console errors.
- **Manual verification:** 2026-12-21 agent: headless Chrome on iPhone 16 Plus viewport and desktop, all routes navigated, screenshots reviewed (docs/phase-01/screens).
- **Known limitations:** Not tested on a real iPhone.

### ILP-01-04 — Telepíthető PWA

- **Status:** Completed · **Priority:** P0 · **Depends on:** ILP-01-03 · **Decisions:** 9.6,14
- **Description:** Manifest, ikonkészlet, service worker, offline app shell, biztonságos frissítési értesítés.
- **Acceptance:** HTTPS alatt telepíthető; offline shell nyílik; aktív edzés nem szakad meg frissítés miatt.
- **Implementation:** vite-plugin-pwa (injectManifest) with custom service worker: precached app shell, SPA navigation fallback, no runtime caching of API responses, cache prefix ilp-pro and removal of foreign caches on activation; Hungarian manifest (standalone, lang hu, 192/512/maskable icons, apple-touch-icon); update prompt activates a waiting worker only on user action and stays hidden while an update hold (active workout) is set; vercel.json with SPA rewrites, no-cache for sw.js/index.html and security headers.
- **Tests:** Unit test for update hold logic. Headless Chrome on production build: manifest linked and valid, Chrome reports no installability errors, service worker controls page after reload, caches all prefixed ilp-pro, deep link /fejlodes opens offline.
- **Manual verification:** 2026-12-21 agent: offline screenshot reviewed (.visual/offline-desktop.png).
- **Known limitations:** Installability verified on localhost (secure context), not on the real HTTPS domain or on iOS Safari. The active-workout hold is wired to the workout screen in ILP-06-07.
- **Outstanding:** Final icons after logo choice.

## Phase 02

### ILP-02-01 — Pro adatmodell és migrációk

- **Status:** Completed · **Priority:** P0 · **Depends on:** ILP-01-04 · **Decisions:** 9.4,11,21
- **Description:** Új pro_ táblák és indexek, tulajdonos FK-k, check constraint-ek, RLS; régi adatok változatlanul.
- **Acceptance:** Migráció ismételhető helyi fixture-ön; idegen owner nem olvashat/írhat; semmi éles destruktív művelet.
- **Implementation:** Data model for 33 owner tables in src/data/schema/model.ts; generator produces reviewable SQL (tables with check constraints, owner-scoped composite FKs, live-row unique indexes, one-active-program and one-custom-method-profile partial unique indexes, RLS select/insert/update with USING+WITH CHECK, grants to authenticated only, no delete grant) and TS row types. Hand-written migrations: schema `pro` + owner allow-list + is_owner()/whoami(); sync infrastructure (change log, mutation registry, server metadata trigger, LWW comparator, same-day workout guard); private photo bucket with owner-prefix policies. Migration guard extended (IS DISTINCT FROM false positive fixed).
- **Tests:** npm run test:db on disposable local PostgreSQL 16 + stub auth/storage: 15/15 passed — migrations applied twice (idempotent, 36 tables), non-owner sees 0 rows and cannot sync or read the allow-list, a second allow-listed account cannot read or hijack rows, RLS blocks foreign owner_id inserts, no DELETE permission, constraint and one-active-program violations rejected, cross-owner FK rejected, arrays round-trip, photo bucket private with 4 policies. check-migrations: 5 files OK; schema generator --check up to date.
- **Manual verification:** 2026-12-21 agent: migrations applied twice by psql to a fresh disposable database (36 tables, 106 policies); generated SQL reviewed.
- **Known limitations:** Verified against a stub of Supabase auth/storage on plain PostgreSQL 16, not a real Supabase project (Docker unavailable; PostgREST download blocked in this workspace).
- **Outstanding:** Owner runs the 5 migrations, exposes schema `pro` in Data API settings and inserts the owner UUID (setup guide §4–5).

### ILP-02-02 — OTP-only belépés

- **Status:** Completed · **Priority:** P0 · **Depends on:** ILP-02-01 · **Decisions:** 9.7–12
- **Description:** Meglévő fiókra e-mail kód, nem magic link; új regisztráció tiltva; kódot appban ellenőrizd, session refresh, logout.
- **Acceptance:** Helyes kód beléptet; rossz/lejárt kód és 429 kezelve; más fiók nem fér hozzá; jelszófolyamat nincs.
- **Implementation:** Email OTP code sign-in (signInWithOtp shouldCreateUser:false → verifyOtp type email), code entered in the app (one-time-code autocomplete, 6–10 digits), no magic link and no password flow; Hungarian error mapping for invalid/expired code, 429 rate limit with countdown, sign-up disabled, offline; owner check via pro.whoami() — non-owner is signed out; verified owner cached for offline start; expired session keeps local access and pauses uploads; explicit sign-out warns about pending changes and deletes the owner's local database.
- **Tests:** Vitest: error mapping (6 cases), login flow with wrong then correct code, rate-limit cooldown, no link/password UI, non-owner sign-out, offline start of a verified owner, local mode. Headless Chrome against an unreachable backend: Hungarian offline error shown, email not persisted in localStorage.
- **Manual verification:** 2026-12-21 agent: login screen reviewed on iPhone 16 Plus viewport; fixed email field being marked invalid on network errors.
- **Known limitations:** Real Supabase Auth e-mail delivery not exercised here; the live check is ILP-11-02. B-01: code e-mails need an editable template (pre-2026-06-03 project) or custom SMTP.
- **Outstanding:** B-01 owner decision before go-live.

### ILP-02-03 — Eszközalapú alkalmazászár

- **Status:** Completed · **Priority:** P0 · **Depends on:** ILP-02-02 · **Decisions:** 9.13
- **Description:** Vizsgáld a támogatott platformazonosítást; csak valós hitelesítéssel védj, biztonságos fallback.
- **Acceptance:** Nem támogatott esetben világos jelzés; nincs álbiometria; zárolva fotó és napló nem látszik.
- **Implementation:** Optional app lock with a WebAuthn platform credential (userVerification required); unlock accepted only for the registered credential with the authenticator-data UV flag; while locked the app tree is not rendered; re-lock after 60 s in background; disabling requires a successful unlock; unsupported devices get a clear Hungarian message and no toggle.
- **Tests:** Vitest: UV flag parsing, unsupported environment (no fake biometrics), enable/unlock success, failure without UV, cancelled prompt, gate renders no app content while locked.
- **Manual verification:** 2026-12-21 agent: Settings in headless Chrome (no platform authenticator) shows the unavailable message.
- **Known limitations:** Not tested with real Face ID/Touch ID; iOS PWA WebAuthn behaviour remains a device risk. Client-side gate only, not a server factor.

### ILP-02-04 — IndexedDB adatmodell

- **Status:** Completed · **Priority:** P0 · **Depends on:** ILP-02-03 · **Decisions:** 9.14–15
- **Description:** Verziózott object store-ok, tulajdonosonként elkülönített cache, atomikus helyi írás, offline outbox.
- **Acceptance:** Reload és offline újraindítás megőrzi a mentett adatot; migráció nem veszít rekordot.
- **Implementation:** IndexedDB via idb: database per owner (`ilp-pro:<owner>`), versioned append-only migrations, store per synced table plus outbox/rejected/meta/active_draft; LocalStore writes record + outbox mutation atomically, tombstone deletes, monotonic logical clock and per-device sequence, owner-checked remote apply.
- **Tests:** Vitest (fake-indexeddb): data and outbox survive reopen, monotonic clock when device time goes back, tombstones hidden from lists, owner partitioning, schema upgrade v1→v2 keeps records and outbox.
- **Manual verification:** 2026-12-21 agent: data page in headless Chrome opens the local database in local mode without errors.
- **Known limitations:** Browser may evict storage; the app offers persistent-storage request and warns (data page).

### ILP-02-05 — Idempotens szinkron

- **Status:** Completed · **Priority:** P0 · **Depends on:** ILP-02-04 · **Decisions:** 9.16–20
- **Description:** Per-record last-write-wins, stabil UUID és mutation id, tombstone; újrapróbálkozás és pull cursor.
- **Acceptance:** Ismételt mutation nem duplikál; régebbi verzió nem írja felül az újabbat; törlés nem támad fel.
- **Implementation:** Sync engine: ordered outbox push in batches, idempotent mutation ids, record-level LWW (time, device, sequence) identical on client and server, tombstones participate, rejected results quarantined without data loss, cursor pull from a monotonic server sequence with a 3 s visibility hold, single-flight, exponential backoff with jitter, triggers on start/change/online/visible/manual; Supabase adapter with error translation.
- **Tests:** Vitest: push/idle, offline retains pending + 2 s backoff, lost response + retry produces no duplicate, two-device convergence and no tombstone resurrection, rejection quarantine, local-only mode, backoff cap, Supabase RPC parameter names and error translation. DB tests: duplicate replay, stale older edit, delayed create vs newer tombstone, ordered cursor pull, visibility hold, clock-skew rejection.
- **Manual verification:** 2026-12-21 agent: reviewed sync contract against TECHNICAL_ARCHITECTURE; documented in docs/architecture/SYNC.md.
- **Known limitations:** supabase-js → PostgREST → SQL path not executed end-to-end in this workspace; each side tested separately. Residual pull edge case: push transactions longer than 3 s.
- **Outstanding:** End-to-end check against the real project in ILP-11-02.

### ILP-02-06 — Szinkron státusz és manuális mentés

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-02-05 · **Decisions:** 8.28,9.20
- **Description:** Diszkrét ikon, függő műveletek, offline/hiba jelzés, utolsó sikeres szinkron és manuális újrapróba.
- **Acceptance:** Offline írás után pending látszik; sikeres feltöltés frissíti időpontot; hiba nem rejti el a mentetlen állapotot.
- **Implementation:** Sync indicator with icon + text (Szinkronban, n függő, Offline, Hiba, n elutasítva, Helyi, Belépés kell) top-right on mobile and in the desktop rail, linking to the data page; data page shows pending and rejected counts, last successful sync, next retry and a manual sync button.
- **Tests:** Vitest: local status text and no sync button in local mode. Engine tests cover pending after offline write, lastSuccessAt update, error keeps pending visible.
- **Manual verification:** 2026-12-21 agent: indicator and data page screenshots reviewed (mobile and desktop, dark/light).
- **Known limitations:** Visual states other than local-only were verified by unit tests, not screenshots (no backend here).

### ILP-02-07 — Verziózott backup és restore

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-02-06 · **Decisions:** 9.24–27,5.33
- **Description:** JSON-export/import, séma és tulajdonos ellenőrzés; előnézet, előzetes backup, atomikus restore; fotófájlok külön manifesttel.
- **Acceptance:** Hibás verzió elutasítva; round-trip visszaállít; rossz fájl nem írja felül az adatot; nincs v6 importer.
- **Implementation:** Versioned JSON backup (format, schemaVersion 1, appVersion, exportedAt, ownerId, all tables incl. tombstones, photo manifest); preview validates JSON, format, version, owner, metadata, duplicate ids, references and 50 MB limit, shows counts; restore auto-downloads the current state first, then replaces all tables in one IndexedDB transaction and re-queues rows (server keeps newer changes); update prompt held during restore; no v6 importer.
- **Tests:** Vitest: exact round-trip incl. tombstones, rejection of non-JSON, foreign file, unsupported version, other owner, broken reference, oversize; failing restore leaves data untouched; page test: foreign file rejected without restore button, valid backup shows restore.
- **Manual verification:** 2026-12-21 agent: data page reviewed; replaced English native file picker text with Hungarian control.
- **Known limitations:** Photo binary payload in a portable backup arrives with photos in ILP-08-03.

## Phase 03

### ILP-03-01 — Gyakorlatkatalógus és seed

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-02-07 · **Decisions:** 2.1,3–5,7
- **Description:** 100–150 gyakori gyakorlat magyar adatokkal, fő/másodlagos izom, mozgásminta, felszerelés, nehézség, terhelési jelleg, variánscsoport.
- **Acceptance:** 100–150 egyedi ID, hiánytalan kötelező mezők; variánsok külön statisztikát kapnak.
- **Implementation:** Bundled catalog of 132 exercises (src/domain/exercise/seed.ts) with stable ids, Hungarian names, original instructions and common errors, primary/secondary muscles (incl. three deltoid heads), movement pattern, equipment requirements, difficulty, load mode, implement, unilateral flag and variant group; taxonomy with Hungarian labels; merged with custom exercises and preferences.
- **Tests:** Vitest: 132 unique ids and names, every required field present and valid against the taxonomy, load mode ↔ implement consistency, no fabricated video links, variants keep separate ids.
- **Manual verification:** 2026-12-21 agent: catalog list (132) and detail pages reviewed in headless Chrome on iPhone 16 Plus and desktop.
- **Known limitations:** Exercise texts are original but have not been reviewed by a coach; the owner should review wording.

### ILP-03-02 — Gyakorlatadatlap és média

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-03-01 · **Decisions:** 2.4,8.24
- **Description:** Kép, leírás, gyakori hibák, opcionális videólink; jogtisztán vagy eredeti; képek csak adatlapokon.
- **Acceptance:** Linkek ellenőrizhetők; hiányzó kép fallback; nincs kép az edzésnapló sorain.
- **Implementation:** Exercise detail page: original movement pictogram (D-16), muscles, pattern, equipment, load mode, difficulty, instructions, common errors, optional https-only video link shown with its host and opened with noopener; missing image falls back to the pattern pictogram; images appear only on catalog/detail screens.
- **Tests:** Vitest: video link validation (https only; javascript:, http rejected). Visual check: detail route renders on both viewports with no overflow.
- **Manual verification:** 2026-12-21 agent: detail screenshots reviewed (mobile/desktop).
- **Known limitations:** Pictograms are generic per movement pattern, not per exercise.
- **Outstanding:** The workout log rows (Phase 06) must not show images — to be verified there.

### ILP-03-03 — Saját gyakorlat és preferencia

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-03-02 · **Decisions:** 2.2,6,13
- **Description:** Saját rekord teljes mezőkészlettel, kedvenc, kizárt, szubjektív értékelés/célizom/kényelmetlenség.
- **Acceptance:** Kizárt nem generálható; szerkesztés nem írja át a történeti snapshotot.
- **Implementation:** Custom exercises with the full field set (create, copy from a seed exercise, edit), duplicate-name and URL validation; per-exercise favourite, excluded, four 1–5 subjective ratings and notes; excluded exercises are removed from generation candidates and substitutions; edit notice that history keeps its snapshot.
- **Tests:** Vitest: custom exercise from seed copy saved and opened; favourite/exclude/rating saved; rapid preference taps produce exactly one row; excluded never in generationCandidates; validation rules.
- **Manual verification:** 2026-12-21 agent: form and detail pages reviewed in headless Chrome.
- **Known limitations:** History snapshots are written by the workout log (Phase 06); the guarantee is verified there.

### ILP-03-04 — Keresés és szűrés

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-03-03 · **Decisions:** 2.5,8.11–12
- **Description:** Név, izom, felszerelés, minta, nehézség, saját eszköz, kedvencek; gyakorlat és terv globális keresője.
- **Acceptance:** Kombinált szűrés offline; üres állapot; kiválasztás tervezőből és menüből.
- **Implementation:** Offline search (accent- and case-insensitive, multi-word) with combined filters: muscle, movement pattern, equipment, max difficulty, only my equipment, favourites, show excluded; result count, empty state with reset; global search page reachable from mobile header and desktop rail; reusable ExercisePicker for the plan editor.
- **Tests:** Vitest: accent-free search, combined filters, empty state and reset, only-my-equipment with empty inventory, picker selection callback.
- **Manual verification:** 2026-12-21 agent: catalog and search routes checked in headless Chrome (no overflow, 44 px targets).
- **Known limitations:** Plans join the global search in Phase 04.
- **Outstanding:** ILP-04: include plans in /kereses.

### ILP-03-05 — Felszerelésleltár

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-03-04 · **Decisions:** 1.5,2.8–9
- **Description:** Egy szerkeszthető profil, rúd/EZ saját súly, tárcsa darabszám, kézisúlyzók, pad, húzódzkodó, tolódzkodó, felső csiga, állvány hiánya.
- **Acceptance:** A felső csigás korlátozás menthető; nem ajánl rack-et igénylő gyakorlatot.
- **Implementation:** Single equipment profile: bars (straight/EZ, own mass), plates (weight, total pieces, fit bar/dumbbell/both), fixed dumbbells, dumbbell handles, kettlebells, bench (flat/adjustable), rack, pull-up bar, dip bar, cable (high/low pulley, max, increment), machines, band; capability derivation used as a hard constraint; missing-rack notice.
- **Tests:** Vitest: high-pulley-only cable excludes low-cable exercises; no rack excludes rack exercises (back squat, bench press); equipment validation; UI test adds a bar and plates.
- **Manual verification:** 2026-12-21 agent: equipment page reviewed in headless Chrome.
- **Known limitations:** Machine list is fixed (6 machine types).

### ILP-03-06 — Súlykalkulátor

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-03-05 · **Decisions:** 2.9–10,3.14–15
- **Description:** Számíts legális szimmetrikus tárcsakombinációt és elérhető súlyokat, gépi/egykezes/BW egység szerint.
- **Acceptance:** Tárcsaszám nem túlléphető; lehetetlen súly nem javasolható; nagy ugrás látható.
- **Implementation:** Pure gram-precise calculator: symmetric barbell loading limited to owned plate pairs, fewest-plates breakdown per side, adjustable dumbbell pairs vs single, fixed pairs, cable/machine stacks, bodyweight added load; next achievable weight with theoretical vs real step, kg and % delta and large-jump flag; calculator UI with nearest below/above and plates per side.
- **Tests:** Vitest: spec fixture (20 kg bar, 2×5 + 2×2.5: 35 reachable, 36 not), plate counts never exceeded, fractional plates, fewest-plate breakdown, dumbbell pair vs single, stacks, added load, 70→72 with 2 kg step, large jump 30→35 flagged, no heavier weight → none; UI test: target 36 shows 35 kg and 5 + 2,5 per side, never 36.
- **Manual verification:** 2026-12-21 agent: calculator exercised through the UI test and reviewed visually.
- **Known limitations:** Large-jump threshold is an engineering assumption (E-16).

### ILP-03-07 — Helyettesítő gyakorlatok

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-03-06 · **Decisions:** 2.11–12,3.29
- **Description:** Rangsor izom, mozgásminta, eszköz és kizárás szerint; egyszeri vagy végleges csere.
- **Acceptance:** Rack nélküli guggolás alternatívái kompatibilisek; csere nem módosít történeti edzést.
- **Implementation:** Ranked substitutions: only equipment-compatible and non-excluded exercises sharing the primary muscle or pattern; score by muscle, pattern, variant group, load mode, shared secondaries, laterality and preferences (discomfort penalised); reasons shown in Hungarian; pure function that never modifies plans or history.
- **Tests:** Vitest: without a rack all back-squat alternatives are rack-free and compatible, excluded alternative never offered, top result trains quads with reasons, inputs not mutated.
- **Manual verification:** 2026-12-21 agent: alternatives list reviewed on the detail page.
- **Known limitations:** One-off vs permanent swap actions are applied by the workout (Phase 06) and plan editor (Phase 04).
- **Outstanding:** Phase 04/06: wire 'egyszeri / végleges csere'.

## Phase 04

### ILP-04-01 — Profil, célok, prioritások

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-03-07 · **Decisions:** 1.3,9–12,14
- **Description:** Magasság, életkor, tapasztalat, cél, idő, korlátozás, céltestsúly, izomprioritás; négy edzéscél.
- **Acceptance:** Korlátozás és prioritás eljut a generátorba; adat opcionális, ahol nem szükséges.
- **Implementation:** Profile and goals page: height, birth year (age), experience, four goals, target weight and date, preferred session length, structured movement patterns to avoid plus free-text note, per-muscle priority (0–3) and optional weekly set targets; all optional; buildGeneratorContext passes goal, age, time, avoided patterns, note and priorities to the generator; avoided patterns and priorities already drive the plan check.
- **Tests:** Vitest: profile validation (all optional, ranges), profile and priority saved via UI, generator context includes limitations and priorities and ignores priority 0.
- **Manual verification:** 2026-12-21 agent: /edzesterv/profil reviewed in headless Chrome on both viewports.
- **Known limitations:** Free-text limitations are passed through, not interpreted (no medical inference).

### ILP-04-02 — Terv CRUD és archiválás

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-04-01 · **Decisions:** 1.4,6,8,2.14–15,21
- **Description:** Szabad napok és gyakorlatok, egy aktív terv, mentett/archivált tervek; Upper/Lower az egyetlen beépített sablon; másolás.
- **Acceptance:** Duplikálás új ID-t ad; egyszerre csak egy aktív terv; manuális szabad felosztás lehetséges.
- **Implementation:** Plans list with active plan, saved and archived plans; create empty plan or from the single built-in Upper/Lower template; free days and exercises; copy with new ids; activate (previous active becomes saved, written first so the server's one-active index holds); archive and restore.
- **Tests:** Vitest: duplicate gets new program/day ids and '(másolat)' name; two activations leave exactly one active and outbox order draft→active; template uses only catalog exercises and is valid; UI flow creates from template.
- **Manual verification:** 2026-12-21 agent: plans list and template creation exercised in headless Chrome (visual-check flow) and UI test.

### ILP-04-03 — Nap és gyakorlat szerkesztő

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-04-02 · **Decisions:** 2.14,16,19
- **Description:** Sorozatszám, ismétléstartomány, súly, RIR, pihenő, sorozatonként célok; sorrend szerkeszthető.
- **Acceptance:** Sorozat-cél felülírás működik; valid min/max; 2:30 alap max felülírható.
- **Implementation:** Day and exercise editor: day name, weekday, time limit, exercises with work/warm-up sets, rep range, RIR target, rest (default 2:30, editable up to 15 min), planned weight, notes, per-set overrides (rep range, RIR) where only values differing from the exercise default are stored; reorder up/down, copy, delete; compact summary line with collapsible parameters on mobile; Hungarian validation blocks saving.
- **Tests:** Vitest: validation (sets, reps min/max, rest, override index/range), set override wins over exercise default, default rest 150 s; UI test: min > max shows the Hungarian message and disables saving.
- **Manual verification:** 2026-12-21 agent: editor screenshots reviewed; fixed truncated exercise names on mobile by moving actions below the name and collapsing parameters.

### ILP-04-04 — Szuperszett és terhelési módok

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-04-03 · **Decisions:** 2.17–20,4.23,29
- **Description:** Munka/bemelegítés, két gyakorlat összekapcsolása; barbell összsúly, DB per kéz, BW hozzáadott/rásegítő; közös ismétlésszám.
- **Acceptance:** Nincs drop-set scope; oldalanként nem kötelező adat; szuperszett nem szakad ketté.
- **Implementation:** Warm-up vs work sets; supersets of exactly two adjacent exercises (pair/unpair), moved and copied as one block, removal of one half dissolves the pair; planned-weight label follows the load convention (barbell total, dumbbell/kettlebell per implement, bodyweight added or assisted); unilateral exercises use one shared rep count; no drop-set scope.
- **Tests:** Vitest: superset is two adjacent items, moves as a block, copying inserts after the pair, deleting one dissolves it, validation rejects a split pair; day duplication keeps pairs with new group ids.
- **Manual verification:** 2026-12-21 agent: superset rendering (pair frame, rest-after-pair note) reviewed in the editor.

### ILP-04-05 — Tervverzió és immutable snapshot

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-04-04 · **Decisions:** 2.22,7.18–19
- **Description:** Aktiváláskor verzió, módosítás új verzió; lezárt session snapshot; rövid undo ajánlás alkalmazása után.
- **Acceptance:** Régi edzés értékei nem módosulnak; verziólista olvasható; undo csak közvetlenül.
- **Implementation:** Every save creates a new immutable version (fresh ids, relational rows) in one transaction; version list with notes, dates and read-only content view; immediate undo after a save creates a version restoring the previous configuration; unsaved edits are autosaved locally and restored after reload.
- **Tests:** Vitest: version 1 row byte-identical after saving version 2; 4 new day rows per version; undo yields version 3 with the original values; UI flow save → 'Mentve: 2. verzió' → undo → 'Visszavonva: 3. verzió' with value restored.
- **Manual verification:** 2026-12-21 agent: version list and undo exercised through the UI test and reviewed in the editor.
- **Known limitations:** Session snapshots are written in Phase 06; their immutability is covered there and by the server same-day rule.

### ILP-04-06 — Ütemezés és spontán edzés

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-04-05 · **Decisions:** 1.7,13,3.3,24,4.5
- **Description:** Fix naptári nap vagy sorrendi edzés; kihagyás és spontán üres/sablon/másolat; spontán nem lépteti tervet.
- **Acceptance:** Kihagyott edzés státuszt kap és tovább lehet lépni; spontán edzés külön jelölt.
- **Implementation:** Sequence scheduling (next day after the last resolved one, by stable day ordinal) and fixed-weekday scheduling (today or next unresolved planned weekday); skip creates a resolved-but-not-completed occurrence and advances; spontaneous workouts are excluded from scheduling by design; home page shows the real next workout of the active plan; additive migration lets occurrences exist without a mesocycle.
- **Tests:** Vitest: sequence order with completed and skipped, weekday mode today/next/after-skip, ISO weekday; skip row state; UI flow: skip moves 'Felsőtest A' → 'Alsótest A' on plans page and home. DB: migration applied twice, column nullable.
- **Manual verification:** 2026-12-21 agent: plans page next-workout card reviewed.
- **Known limitations:** Starting a workout (one-tap) and spontaneous sessions are Phase 06.
- **Outstanding:** ILP-06-01: start from the next-workout card.

### ILP-04-07 — Időbecslés és tervellenőrzés

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-04-06 · **Decisions:** 1.12,2.25–29
- **Description:** Edzésidő becslés, volumen, gyakoriság, izomegyensúly, felszerelés, regeneráció; kompromisszumos rövidítés jóváhagyással.
- **Acceptance:** Nem kompatibilis terv jelölve; időkorlát eltérés látható; jóváhagyás nélkül nincs írás.
- **Implementation:** Per-day time estimate (no final rest, superset rest after the pair) and plan check: incompatible or excluded exercises with one-tap compatible swaps, avoided patterns, time over limit with a shortening proposal (preview of set changes; written only after 'Jóváhagyom és mentem' as a new version), weekly direct vs indirect (×0.5) sets, priority volume and frequency gaps, push/pull balance, consecutive-day recovery load. Thresholds labelled as assumptions.
- **Tests:** Vitest: estimate 575 s example, direct vs indirect separate, check finds incompatible/over_time/avoided/volume_low/frequency_low without mutating the plan, shortening preview keeps ≥2 sets and only changes the plan when applied.
- **Manual verification:** 2026-12-21 agent: check panel and volume table reviewed in the editor.
- **Known limitations:** Estimate and thresholds need validation with real logs (E-21).

## Phase 05

### ILP-05-01 — Mezociklus életciklus

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-04-07 · **Decisions:** 3.1–4,6,24,26–28
- **Description:** Szabad hossz, 6 hét alap; fokozatos intenzitás, tervezett/adaptív deload; hét lezárása resolved napok után; manuális pause.
- **Acceptance:** Minden kész vagy kihagyott nap után lép; pause nem léptet; deload állítható és külön edzésnap könnyíthető.
- **Implementation:** Mesocycle lifecycle: free length (default 6 weeks from the method profile), weekly targets with decreasing RIR and a configurable last-week deload (volume, load factors, RIR), start for the active plan version, pause/resume/complete/cancel, one running cycle at a time; week advances only when all planned days of the week are resolved; pause freezes; skips attach to the current cycle week; applyDeload ready for a lighter single session (wired at workout start in Phase 06).
- **Tests:** Vitest: week targets [3,3,2,2,1,4] with deload, deload toggle off, applyDeload; spec fixture 3 completed + 1 skipped → 100 % resolved / 75 % completed / week 2; incomplete week stays; pause freezes; only one running cycle (CycleError); UI: start → '1. hét / 6' → pause → resume → complete shows 'Nincs elég adat'.
- **Manual verification:** 2026-12-21 agent: cycles page reviewed in headless Chrome on both viewports.
- **Known limitations:** Lighter single-session option appears in the workout start flow (ILP-06-01).
- **Outstanding:** ILP-06-01: offer 'könnyített nap' using applyDeload.

### ILP-05-02 — Makrociklus és célmérföldkő

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-05-01 · **Decisions:** 1.14,3.5,7.25
- **Description:** Több mezociklus, rövid/hosszú cél, mérföldkövek; edző célértékelése ciklus végén.
- **Acceptance:** Több ciklus sorrendben és évben látszik; automatikus célértékelés csak lezáráskor.
- **Implementation:** Macrocycles with name, goal, start/end dates and milestones (label, date, done); mesocycles linkable to a macrocycle and listed in chronological order with dates and status; goal evaluation shown only for completed cycles.
- **Tests:** Vitest: macrocycle with a milestone created through the UI; cycle history listing; evaluation only on completed cycle.
- **Manual verification:** 2026-12-21 agent: macrocycle editor and history reviewed.
- **Known limitations:** Yearly view is a chronological list; charts come with statistics (Phase 07).

### ILP-05-03 — RIR felülírás és napló típus

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-05-02 · **Decisions:** 3.7–11,18
- **Description:** Heti cél → gyakorlat → sorozat; tényleges RIR nullable 0–5, 5+, failed flag; cél és tény külön.
- **Acceptance:** 0 nem üres; failed nem RIR; hiányzó RIR nem lesz célérték automatikusan.
- **Implementation:** Effective target RIR precedence set override > exercise > week; actual RIR stored nullable with values 0–5 and 5+ and a separate failed flag (schema since Phase 02); engine treats 0 as a value, 5+ as lower bound 5, failed as its own signal, and never substitutes the target for a missing actual RIR; LoggedSet keeps targets and actuals apart.
- **Tests:** Vitest: precedence cases; RIR 0 evaluated (not empty); failed → review, not a RIR; missing RIR → low-confidence hold.
- **Manual verification:** 2026-12-21 agent: rules reviewed against TRAINING_ENGINE_SPEC §1.
- **Known limitations:** Data entry UI for actual RIR is the workout logger (ILP-06-04).

### ILP-05-04 — Dupla progresszió

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-05-03 · **Decisions:** 3.12–20,31
- **Description:** Összes munkasorozat felső határ + megfelelő RIR; 2 kg default, 1/2/4, egyedi lépcső; elérhető súly, hiányzó RIR alacsony bizonyosság.
- **Acceptance:** 70→72 példa megfelelő; hiányzó RIR nem magas bizonyosság; nagy ugrás jelzés és jóváhagyás.
- **Implementation:** RIR double progression: all prescribed work sets at the top of the range with known RIR ≥ target → next achievable load from the owner's equipment with kg/% delta and large-jump warning; increment from the method (2 kg default, 1/2/4/custom); missing RIR → low-confidence hold; failed → review; one miss → hold; persistent miss at the same load → reduction to an achievable weight; deterministic fingerprints; always requires approval.
- **Tests:** Vitest: 70→72 fixture, 10/9/10 no increase, missing RIR low confidence, RIR 0 and failed handling, achievable-only with large jump flagged, no heavier weight → hold, persistent miss → 65 kg with source sessions, no history → insufficient data, deterministic fingerprint.
- **Manual verification:** 2026-12-21 agent: outputs reviewed for Hungarian reasons and approval flag.
- **Known limitations:** Bodyweight assisted progression uses signed assist load as the comparable load (assumption E-25).
- **Outstanding:** Shown to the user from Phase 06 (workout summary) and Phase 09 (Iron Coach).

### ILP-05-05 — Trend, stagnálás, terheléscsökkentés

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-05-04 · **Decisions:** 3.16–17,21–25,29–30
- **Description:** Összehasonlítható súly/ismétlés/RIR trend, általános fáradás, volumen és visszatérés; egyetlen rossz edzés nem automatikus tervcsere.
- **Acceptance:** Kevés adatnál nincs trend; visszatérési javaslat külön; terv változatlan elfogadásig.
- **Implementation:** Comparable-session trend (best set e1RM per session, deload excluded, variants separate): none < preliminary (low) < trend with medium/high confidence; stagnation = stable; one general fatigue signal needing several declining exercises or decline + high reported fatigue; separate conservative return-after-break recommendation; nothing changes the plan.
- **Tests:** Vitest: e1RM fixtures 88,67 and 93,33, invalid ranges null; trend none/preliminary/improving/stable; deload excluded; return thresholds; fatigue signal requires more than one signal.
- **Manual verification:** 2026-12-21 agent: thresholds documented as assumptions (E-25).
- **Known limitations:** Thresholds unvalidated (E-25).

### ILP-05-06 — Módszertani profilok

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-05-05 · **Decisions:** 2.23,7.6–11
- **Description:** Négy célprofil, egy saját szerkeszthető profil, 6 hetes RIR preset, haladó paraméterek és globális ajánláskapcsoló.
- **Acceptance:** Validált tartományok; szabálymódosítás nem ír régi ajánlást; kikapcsolás elrejti új ajánlást.
- **Implementation:** Four presets (izomépítés, erőnövelés, fogyás melletti izommegőrzés, általános fittség) with 6-week RIR presets and one editable custom profile (cycle length, weekly RIR, sets, rep range, increment 1/2/4/custom, deload, advanced: trend sessions, preliminary sessions, reduction %); zod-validated ranges with Hungarian messages; exactly one selected profile; custom saves bump the rule version; global Iron Coach switch in preferences.
- **Tests:** Vitest: presets valid, invalid custom values rejected with Hungarian messages, one selected profile, custom rule version custom-1 → custom-2, UI validation message.
- **Manual verification:** 2026-12-21 agent: methodology page reviewed on both viewports.
- **Known limitations:** The switch only stores the preference; recommendation generation honours it in Phase 09.
- **Outstanding:** ILP-09-01: respect coach_enabled.

### ILP-05-07 — Helyi tervgenerátor

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-05-06 · **Decisions:** 1.4,10,2.23–31
- **Description:** Deterministic seed/rangsorolás; cél, napok, korábbi teljesítmény, eszköz, preferencia, regeneráció, idő, prioritás; előnézet és szerkesztés.
- **Acceptance:** Offline fut; kizárt/nem kompatibilis kizárva; megmagyarázott kompromisszum; aktiválás csak jóváhagyással.
- **Implementation:** Deterministic local generator: split by days per week (full body / upper-lower / mixed), slot-based selection scored by pattern fit, favourites, preference, discomfort, history and load mode with id tie-breaks and A/B rotation; excludes excluded, incompatible, avoided and too-difficult exercises; priority muscles +1 set, recovery concerns −1; time budget trims accessories then sets with explanations; preview with explanations and compromises; saved only as a draft program (activation separate).
- **Tests:** Vitest: identical output for identical input, valid plan, no excluded/incompatible/avoided exercise, priority +1 set, explained missing slot, time-budget compromises; UI: preview then save creates a non-active draft and opens the editor.
- **Manual verification:** 2026-12-21 agent: generator page and preview reviewed.
- **Known limitations:** Split rules are assumptions (E-25).

### ILP-05-08 — Ciklusértékelés és új terv

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-05-07 · **Decisions:** 3.6,31,5.25
- **Description:** Összesítés és javasolt következő ciklus kezdősúly, megtartás/csere, volumen, deload.
- **Acceptance:** Nincs automatikus aktiválás; forrásedzések azonosíthatók; elégtelen adat jelölve.
- **Implementation:** Cycle evaluation: per exercise sessions with source ids, trend, suggested next start load (progression proposal, achievable only), keep vs consider swap, insufficient data flags, completion note and deload advice when several exercises decline; shown for the last completed cycle; nothing activated automatically.
- **Tests:** Vitest: source session ids listed, next start 74 kg from achievable loads, insufficient-data exercise flagged, low completion note; UI shows 'Nincs elég adat' without logged sessions.
- **Manual verification:** 2026-12-21 agent: evaluation panel reviewed (empty-data state).
- **Known limitations:** Real evaluation output needs logged sessions (Phase 06).

## Phase 06

### ILP-06-01 — Egygombos edzésindítás

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-05-08 · **Decisions:** 4.1–5,19
- **Description:** Opcionális tervelőnézet és állapotfelmérés; súlyajánlás/célok; előző munkasúly külön, nem teljes előző sorozat.
- **Acceptance:** Egy gombbal draft; célérték és tény külön; spontán útvonal is működik.
- **Implementation:** One-tap start from the home card and the Edzés page builds a local draft from the active plan's next day: per-set targets (reps, effective RIR with week target, planned weight) kept apart from actual inputs; weight prefilled from plan or previous work weight; previous work weight shown separately (not previous sets); engine suggestion shown with reason and applied only on tap; cycle deload week and optional lighter day (method deload factors, achievable weights); optional preview with check-in (energy, sleep, soreness, stress, sleep hours) saved as session_review; spontaneous start: empty, from any plan day template, or copy of a previous session (never advances the plan).
- **Tests:** Vitest (workout.test.ts): targets vs actuals, previous weight separate, suggestion not auto-applied, spontaneous empty start, lighter day and deload week (sets halved, 90/85 kg achievable, RIR 4); UI (phase06.test.tsx): template plan → activate → home 'Edzés indítása' → /edzes with 'Felsőtest A', 'Előző: nincs adat', 'Cél:' rows.
- **Manual verification:** 2026-12-21 agent: headless Chrome visual-check flow (activate plan → Edzés indítása → active workout) on 430×932 and 1440×900, dark and light; screenshots in docs/phase-06/screens. No real iPhone test.
- **Known limitations:** Check-in values are stored; their use for recommendations comes in Phase 08/09.

### ILP-06-02 — Bemelegítő sorozatok

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-06-01 · **Decisions:** 4.6–10
- **Description:** Nincs általános rutin; gyakorlat, súly és előzmény alapján opcionális bemelegítő javaslat, összecsukható napló, azonos pihenő.
- **Acceptance:** Bemelegítés nem munkavolumen; szerkeszthető; kompatibilis tárcsák; kihagyható.
- **Implementation:** Exercise-specific warmup suggestion (E-28) with achievable loads below the work weight; plan warmupSets pre-adds them, otherwise one tap; collapsible warmup group logged first with the same rest; editable like any set; plate breakdown per side for barbell rows; warmups are never work volume, never count in progress, and undone warmups do not make the workout partial.
- **Tests:** Vitest: 100 kg → 40/60/80 kg, count 4 starts with the empty bar, 23 kg → only 20 kg, defaults by implement/pattern; warmups logged first, excluded from progress and partial state, stored as set_type warmup.
- **Manual verification:** 2026-12-21 agent: reviewed warmup group and plate line in headless Chrome.
- **Known limitations:** Ramp percentages are an assumption (E-28).

### ILP-06-03 — Aktív edzés lista és fókusz

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-06-02 · **Decisions:** 4.11–16,8.24
- **Description:** Aktuális nyitott, többi csukva; automatikus következő, visszalépés, sorrend, csere/kihagyás, minimalista fókusz.
- **Acceptance:** Teljesítés következőt nyit; szuperszett összetart; nincs gyakorlati kép vagy zavaró popup.
- **Implementation:** Active list: focused exercise open, others collapsed; completing a set opens the next one automatically; any exercise/set can be reopened (back navigation); reorder up/down keeps superset pairs together; one-off or permanent swap with ranked alternatives; skip/unskip; add exercise; supersets alternate A→B→A with rest only after the pair; header with elapsed time, set progress, pause and finish; no exercise images and no popups on ticking.
- **Tests:** Vitest: focus moves to next set and next exercise; superset round-robin, no rest after A, rest after B; moving a block keeps the pair; UI: no <img> in log rows; visual-check 'no-log-images' 4/4.
- **Manual verification:** 2026-12-21 agent: headless Chrome review of the focus view on both viewports.
- **Known limitations:** Optional short transition rest inside a superset is not offered (0 s by design).

### ILP-06-04 — Sorozat gyorsbevitel

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-06-03 · **Decisions:** 4.17–24
- **Description:** Plusz/minusz és 16px direkt input, RIR gyors választó, előző sorozat másolás, hozzáadás/törlés, közös ismétlés egyoldalasnál.
- **Acceptance:** Pipa atomikusan ment és rest indul; teljesített sorozat törlés védett; RIR üres maradhat; azonnal javítható.
- **Implementation:** Set row with −/+ steppers (weight steps through achievable loads) and direct 16 px inputs with Hungarian decimals, RIR quick picker 0–5+ plus 'Bukás' (empty allowed), copy previous set, add set, delete (done sets need confirmation), shared reps for unilateral ('Ismétlés / oldal'); the 'Kész' tick marks the set done, stamps the time and starts the rest in one draft change that is persisted immediately; done sets can be corrected in place or reopened.
- **Tests:** Vitest: one change contains done + completedAt + rest deadline; delete of a done set throws without confirmation; correction keeps done; reopen clears rest; RIR stays null; UI: reps 15 + RIR 2 + Kész → rest bar 2:30 and 1/3 sorozat.
- **Manual verification:** 2026-12-21 agent: touch targets ≥ 44 px checked in the active workout (visual-check touch-target-44 4/4).

### ILP-06-05 — Pihenőidő sticky

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-06-04 · **Decisions:** 4.25–29,31
- **Description:** Egysoros hátralévő idő, −15/+15, stop; default 150s max, egyedi felülírás; deadline; auto on/off; superset-pár után.
- **Acceptance:** Lejáratkor eltűnik; háttérből helyes; nincs hang/rezgés; 0 alatt nem fut.
- **Implementation:** Sticky one-line rest bar above the bottom navigation: remaining time, −15, +15, Stop; absolute deadline so it is correct after backgrounding or restart; hidden at expiry; never below zero; no sound or vibration; default from the plan (150 s), per-workout override; auto timer follows preferences.auto_timer, manual start otherwise; after a superset pair only.
- **Tests:** Vitest: 150 → 50 s after a 100 s jump, null at expiry, +15 extends, −15 past zero ends it, auto timer off; visual-check 'rest-bar-one-line' 4/4.
- **Manual verification:** 2026-12-21 agent: rest bar reviewed in headless Chrome on both viewports.
- **Known limitations:** Background behaviour verified by deadline tests and desktop Chrome only; no real iPhone test.

### ILP-06-06 — Tényleges munka- és pihenőidő

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-06-05 · **Decisions:** 4.28,30,5.6
- **Description:** Következő sorozat indítás művelet rögzíti pihenő végét; session elapsed mínusz explicit pause; időmérés hiány esetén ismeretlen.
- **Acceptance:** Korai indítás leállítja timert; 90s valódi rest naplózható; ismeretlen nem nullának álcázott.
- **Implementation:** Explicit start ('Stop' on the rest bar or 'Kezdés' on a set) ends the rest, records the real rest of the previous set and stamps the set start; without it the rest stays unknown (E-29); workout time = elapsed − explicit pauses; summary shows measured rest total/count and the number of unknown rests separately.
- **Tests:** Vitest: early start at 90 s stops the timer and logs 90; no start → null; elapsed 600/900 s across a pause; summary restUnknownCount.
- **Manual verification:** 2026-12-21 agent: UI test presses Stop after restart; rest bar disappears.
- **Known limitations:** Rest is only measured when the user presses Stop/Kezdés.

### ILP-06-07 — Aktív draft helyreállítás

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-06-06 · **Decisions:** 4.32,9.19
- **Description:** Minden input, sorrend, időbélyeg, timer és draft helyileg mentve; nincs élő eszközközi folytatás.
- **Acceptance:** Újraindítás ugyanoda tér vissza; lejárt timer rejtett; kész edzés egyszer kerül felhőbe.
- **Implementation:** Draft (inputs, order, timestamps, timer deadline, focus, review) saved to the local active_draft store on every change, never synced; app restart resumes the same screen; expired timer is hidden; app updates held while a draft exists; finishing writes all rows and deletes the draft in one transaction with draft-derived ids, so the workout reaches the cloud once; discard needs confirmation.
- **Tests:** Vitest: draft round-trip, outbox empty while drafting, atomic finish removes the draft, a repeated finish + sync leaves exactly one session on the (memory) server; UI: unmount → remount restores the logged set and running timer.
- **Manual verification:** 2026-12-21 agent: discard flow exercised in headless Chrome (visual-check workout-flow 4/4).
- **Known limitations:** No live cross-device continuation (by spec).

### ILP-06-08 — Lezárás, összefoglaló és szerkesztés

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-06-07 · **Decisions:** 4.33–37
- **Description:** Hiányos edzés megerősítéssel; rekord, idő, volumen, összehasonlítás, javaslat; opcionális értékelés; csak aznapi edit.
- **Acceptance:** Múlt nap nem szerkeszthető; nincs backdate session; hiányzó sorozat nem teljesnek számol.
- **Implementation:** Finish sheet: partial workouts need confirmation and missing sets are stored as skipped; optional fatigue/wellbeing/notes; summary page with time, work sets (missing shown), reps, volume, measured/unknown rest, per-exercise best vs previous session, records (never on the first session), next-time progression (display only); same-day correction of set values and done/skipped with state recompute; other days read-only, workouts are always dated the start day (no backdating); server trigger also rejects other-day writes.
- **Tests:** Vitest: partial with 2 skipped sets, record table order; canEditSession across Budapest midnight; first session no record, heavier second → weight record, previous best 60×10, volume 650, partial kept by recompute; UI: finish → summary 'Első rögzített alkalom' and 'Sorozatok javítása'.
- **Manual verification:** 2026-12-21 agent: summary reviewed after the UI flow.
- **Known limitations:** Recommendation approval/history is Phase 09.

## Phase 07

### ILP-07-01 — Alapmutatók és naptár

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-06-08 · **Decisions:** 5.1–6
- **Description:** Heti/havi/éves/ciklus szűrők, két időszak, tervteljesítés, interaktív naptár és munka/pihenő/időkeret.
- **Acceptance:** Spontán külön; kihagyás nem teljesítés; null denominator nem százalék; időszakhatár helyes.
- **Implementation:** Fejlődés overview: week/month/year/cycle periods with navigation and an independent second period for comparison; fixed metric cards (planned and spontaneous workouts separate, partials noted, time, work sets, reps, volume, average recorded RIR, average measured rest with unknown count, plan completion, time-limit overruns, active weeks); interactive month calendar (completed, partial, spontaneous, skipped, future planned) with per-day sessions, work vs measured rest, time limit and links to summaries.
- **Tests:** Vitest (stats.test.ts): inclusive boundaries across year/month (2026-12-28…2027-01-03, Feb 2028), spontaneous separate, skip not completion, 50 % from 1 completed + 1 skipped, null without resolved days, calendar statuses incl. no retroactive planned, work time only when all rests measured; UI (phase07.test.tsx): empty dashboard shows '–' and 'nincs lezárt tervezett nap', after a spontaneous workout Spontán 1 / Tervezett 0 / Munkasorozat 1 / RIR 1.
- **Manual verification:** 2026-12-21 agent: /fejlodes reviewed with real logged data in headless Chrome, 430×932 and 1440×900, dark/light (docs/phase-07/screens). No real iPhone test.
- **Known limitations:** Completion counts resolved days only (E-34).

### ILP-07-02 — Gyakorlatgrafikonok

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-07-01 · **Decisions:** 5.7–13
- **Description:** Súly max/átlag/sorozat, ismétlés, volumen, RIR, pihenő, e1RM jelöléssel, relatív erő, simított trend, több gyakorlat abszolút/% összevetés.
- **Acceptance:** Valódi dátumok; hiányzó pont nem nulla; összehasonlítható variánsok; e1RM becslés.
- **Implementation:** Exercise graphs on a real time axis: max/avg load, sets, reps, volume, average RIR, average rest, estimated 1RM (dashed, labelled) and relative strength with the bodyweight valid on that date; missing values are gaps, never zero; optional 3-point trend only with ≥ 3 points; up to 4 exercises compared in absolute or % terms; variants offered separately; table view, legend, hover tooltip; validated colour slots.
- **Tests:** Vitest: real dates, null RIR/relative instead of zero, e1RM 80/82.3/85.5 excluding failed sets, trend values and none below 3 points, % of first point, one point per date.
- **Manual verification:** 2026-12-21 agent: chart reviewed in headless Chrome (desktop light/dark, iPhone viewport); dataviz palette validator run for both surfaces.
- **Known limitations:** Relative strength needs bodyweight entries (Phase 08 adds their UI).

### ILP-07-03 — Rekordmotor és gyűjtemény

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-07-02 · **Decisions:** 5.14–17,8.30
- **Description:** Súly/ismétlés/adott súly/e1RM/volumen rekord, éves/ciklus/all-time; diszkrét edzésjelzés, összesítés.
- **Acceptance:** Bemelegítés és inkomplett kizárva; javítás újraszámol; első rekord nem hamis javulás.
- **Implementation:** Derived record engine: weight, reps, reps at a given load, estimated 1RM and session volume per exercise; all-time, yearly and per-cycle scopes each with their own baseline; warmups, skipped and failed sets excluded; corrections recompute; record list and per-exercise bests collection; discreet trophy marker on the workout summary.
- **Tests:** Vitest: exclusions, first value is baseline (no events), weight/e1RM/volume events, correction 62.5 → 60 removes the record, year/cycle baselines, reps-at-load events; UI: 'Ebben a hatókörben még nincs rekord.' after the first workout.
- **Manual verification:** 2026-12-21 agent: /fejlodes/rekordok reviewed in headless Chrome.

### ILP-07-04 — Izomcsoportlista és volumen

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-07-03 · **Decisions:** 2.25,5.18–24
- **Description:** Egyszerű lista fő izomcsoportok + váll 3 része; közvetlen sorozat csak fő célizomra; becsült közvetett külön; cél, terv/tény és gyakoriság.
- **Acceptance:** Nincs anatómiai heatmap; 3 mell sorozat nem 3 tricepsz közvetlen; indirekt külön mező.
- **Implementation:** Simple muscle list (16 groups incl. 3 deltoid heads), no heatmap: weekly average direct sets (primary muscle only), estimated indirect sets as a separate field, plan sets, target range from the profile with below/within/above labels, frequency per week, antagonist balance pairs.
- **Tests:** Vitest: 3 chest sets → chest 3 direct, triceps 0 direct and 1.5 indirect, warmup excluded, target status 'below'; UI: Mell '1 közvetlen', Tricepsz '0 közvetlen'.
- **Manual verification:** 2026-12-21 agent: /fejlodes/izmok reviewed with data on both viewports.
- **Known limitations:** Indirect factor is an assumption (E-35).

### ILP-07-05 — Heti/ciklus/éves jelentés

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-07-04 · **Decisions:** 5.25–29,34
- **Description:** Heti rövid és részletes, ciklus teljesítmény/volumen/RIR/stagnálás/fáradás/ajánlás, éves összesítő; terv összevetés.
- **Acceptance:** Nincs kompozit pontszám; export egyszerű szöveg; összehasonlítás eltérő cél feltüntetésével.
- **Implementation:** Plain-text reports: weekly short and detailed (metrics, records, muscles, sessions), cycle report (weekly sets/volume/RIR, per-exercise trend, stagnation, one fatigue signal, comparison with the previous cycle stating differing method settings), yearly summary (totals, workouts per month, yearly records); copy and .txt download; no composite score.
- **Tests:** Vitest: empty week text, honest 'nincs tervezett nap'/'nincs rögzítve', no score wording, differing-method warning in comparison.
- **Manual verification:** 2026-12-21 agent: /fejlodes/jelentesek reviewed in headless Chrome.

### ILP-07-06 — Fix statisztikai dashboard és export

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-07-05 · **Decisions:** 5.30–34
- **Description:** Fix kártyák, nincs pinned chart; CSV, XLSX és JSON export; valid dátum/egység; adathiány őszinte.
- **Acceptance:** CSV/XLSX azonos tényleges sorok; üres állapot; nincs mesterséges trend.
- **Implementation:** Fixed dashboard (same cards, same order, no pinned charts); export of one row per set as CSV, XLSX and JSON for all / this year / this month; ISO dates, units in headers, unknown = empty cell; empty-state message; in-repo XLSX writer.
- **Tests:** Vitest: identical CSV and XLSX rows incl. empty cells and escaping, CRC32 check value, empty export; manual: generated XLSX opened with openpyxl and passed `unzip -t`.
- **Manual verification:** 2026-12-21 agent: /fejlodes/export reviewed; XLSX checked with openpyxl.

## Phase 08

### ILP-08-01 — Testsúlynapló és célok

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-07-06 · **Decisions:** 6.1–6
- **Description:** Manuális dátum, mérési javítás/pótlás bármikor, opcionális 7 napos átlag, heti emlékeztető, cél és mérföldkő; nincs BMI.
- **Acceptance:** Hiányzó nap nem interpolált tény; dátum javítása újraszámol; nincs automatikus fogyási előírás.
- **Implementation:** Bodyweight log with manual date (backfill and correction any time, one entry per date, no future dates), list with edit/delete, chart with optional 7-day average from real entries only (≥ 3 in window), target weight/date and milestones on the profile (migration 7), plain progress text, in-app weekly weigh-in reminder; no BMI, no weight-loss prescription.
- **Tests:** Vitest: no interpolated points, average needs 3 real entries, moving an entry's date recomputes, milestones reached/not, reminder weekday logic; DB: milestones JSON round-trip; UI: save 82,4 then correct to 82,1 on the same date → one entry.
- **Manual verification:** 2026-12-21 agent: /fejlodes/test reviewed in headless Chrome on both viewports, dark/light. No real iPhone test.
- **Known limitations:** Reminder is in-app only (no push).

### ILP-08-02 — Testméret és összetétel

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-08-01 · **Decisions:** 6.7–12
- **Description:** Derék/mellkas/csípő/kar/comb; fix lista kötelező teljes mérésnél; testzsír/izomtömeg manuális; rövid útmutató, grafikon és összehasonlítás.
- **Acceptance:** Testsúly külön rögzíthető; részleges mérés draft; valódi mért adat és becslés külön jelölve.
- **Implementation:** Fixed list waist/chest/hip/arm/thigh with short measuring guide; a full measurement requires all five, a partial one stays a local draft; manual fat % and muscle kg labelled as device estimates (dashed in charts); bodyweight logged separately; per-field chart and two-date comparison table.
- **Tests:** Vitest: missing fields reported, comparison diffs with null for unknown; UI: partial (waist + fat %) saved as draft listing the missing fields, restored after an app restart, no measurement row created.
- **Manual verification:** 2026-12-21 agent: measurement form reviewed in headless Chrome.

### ILP-08-03 — Privát fotógaléria

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-08-02 · **Decisions:** 6.13–18,9.26
- **Description:** Dátum, elöl/oldal/hát, optimalizálás, privát bucket, opcionális helyi cache, szöveges fotóútmutató, fotónként törlés.
- **Acceptance:** Nincs public URL; idegen hozzáférés tiltott; törlés a file-t és cache-t törli, méréseket nem.
- **Implementation:** Private photos: date + front/side/back, browser-side optimisation (EXIF orientation, ≤ 1600 px, WebP/JPEG re-encode drops metadata), local file store (IndexedDB v2), upload to private bucket pro-photos under {uid}/ after record sync, optional local copy, display via local copy or 300 s signed URL (no public URL), text guide, per-photo delete removing row, local copy and stored file but not measurements.
- **Tests:** Vitest: fit size never upscales; photo sync with memory storage: offline keeps files, upload then drops non-kept copies, delete removes only that file, weight entries untouched, idempotent re-run; local DB v1 → v2 upgrade keeps records; DB tests: private bucket with four owner policies (existing). Browser: headless Chrome uploaded a 2400×3200 JPEG → 1200×1600 WebP (~6 kB synthetic image), 4/4 runs.
- **Manual verification:** 2026-12-21 agent: real upload in headless Chrome (visual-check photo-optimised 4/4). Live Supabase storage not exercised (owner step ILP-11-02).
- **Known limitations:** Photo files are not included in the JSON backup; live storage policies are verified by the owner after connecting Supabase.
- **Outstanding:** ILP-11-02: live check of photo upload/signed URL/foreign-access denial.

### ILP-08-04 — Fotó-összehasonlító

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-08-03 · **Decisions:** 6.15
- **Description:** Két dátum azonos nézet egymás mellett vagy csúszkával.
- **Acceptance:** Azonos nézet párosítható; hiányzó fotónál érthető állapot; nincs testzsír-becslés képből.
- **Implementation:** Comparison of two dates for the same view, side by side or with a slider; a missing view on either date is stated in words; no body-composition estimate from images.
- **Tests:** Vitest: pairing returns null for the missing side; browser: two dates uploaded, both images rendered in the comparison (visual-check photo-compare 4/4).
- **Manual verification:** 2026-12-21 agent: comparison and slider reviewed on the iPhone viewport screenshot.

### ILP-08-05 — Regeneráció edzésnapon

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-08-04 · **Decisions:** 4.2,35,6.19–24
- **Description:** Opcionális 1–5 alvásminőség, energia, fáradás, kedv, izomláz, stressz, közérzet, alvásóra; szöveges állapot; edzés után értékelés.
- **Acceptance:** Nem edzésnapon nincs kötelező check-in; hiány nem rossz; javaslat jóváhagyható.
- **Implementation:** Optional 1–5 energy, sleep quality, soreness, stress (+ fatigue, wellbeing after the workout) and sleep hours, plus free-text discomfort, only in the workout start flow; text state; ≥ 2 weak signals suggest a lighter day that is applied only when accepted; post-workout rating kept.
- **Tests:** Vitest: unanswered = unknown (not bad), one weak signal = ok, two = reduced with suggestion, wording.
- **Manual verification:** 2026-12-21 agent: start preview with check-in reviewed in headless Chrome.
- **Known limitations:** Thresholds are an assumption (E-39).

### ILP-08-06 — Kihagyási időszak és megjegyzés

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-08-05 · **Decisions:** 6.25–26,3.30
- **Description:** Betegség/szabadság/egyéb dátumtartomány, kényelmetlenség szabad szöveg; kontextus visszatéréshez.
- **Acceptance:** Nincs diagnózis; kihagyott időszak szűrhető; nincs kötelező fájdalomskála.
- **Implementation:** Breaks with category (illness/vacation/other, migration 7), date range (open-ended allowed, close today), free-text note; filter by category; recent or running break shown as return context on the workout start screen; no diagnosis, no pain scale.
- **Tests:** Vitest: recent/running break detection; DB: invalid category rejected; UI: vacation saved with note, illness filter shows none.
- **Manual verification:** 2026-12-21 agent: /edzesterv/kihagyasok reviewed.

### ILP-08-07 — Táplálkozás és saját ételek

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-08-06 · **Decisions:** 6.27–29
- **Description:** Manuális kcal/P/C/F, saját élelmiszer és étkezés mentés, adagok, opcionális saját célok.
- **Acceptance:** Adag szorzása helyes; nincs külső élelmiszer DB vagy automatikus megszorítás; eltérés nem büntető.
- **Implementation:** Manual nutrition: own foods (serving size/unit, kcal, P, C, F), saved meals with per-item snapshots, log by food amount, meal multiplier or manual values, daily totals, optional own targets by effective date, neutral deviation text; no external food database, no automatic restriction.
- **Tests:** Vitest: 150 g of a 100 g food = ×1,5, meal × 2, target in force by date, neutral deviation, day totals; UI: Zabpehely 150 g → 555 kcal / 19,5 g protein in the daily summary.
- **Manual verification:** 2026-12-21 agent: /tovabbiak/taplalkozas reviewed on both viewports.

### ILP-08-08 — Aktivitás és folyadék

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-08-07 · **Decisions:** 6.30–32
- **Description:** Manuális lépés, séta, kardió, egyéb, időtartam; napi folyadék összmennyiség.
- **Acceptance:** Napi összesítő, nincs szokáskövető; import adapter későbbi.
- **Implementation:** Manual steps, walk, cardio, other with steps/minutes/km and note; daily summary; daily fluid total with +250/+500 ml; no habit tracker; import adapters left for later (Phase 12 feasibility).
- **Tests:** Vitest: daily totals by kind.
- **Manual verification:** 2026-12-21 agent: Mozgás tab reviewed.
- **Known limitations:** No device import (by spec, later).

### ILP-08-09 — Fizikai és heti életmód összefoglaló

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-08-08 · **Decisions:** 6.12,33
- **Description:** Testsúly/testméret/aktivitás/regeneráció és abszolút/relatív erő közös nézet.
- **Acceptance:** Nem állít okozati vagy izomtömeg-megőrzési bizonyosságot; hiányt jelöl.
- **Implementation:** Weekly summary page: bodyweight average and change, latest measurements, activity, hydration, nutrition averages vs own target, recovery averages, estimated 1RM per exercise with previous best and relative strength; missing data named; explicit no-causality note.
- **Tests:** Vitest: averages and change, six 'nincs adat' lines on an empty week, no causal wording, final disclaimer.
- **Manual verification:** 2026-12-21 agent: /fejlodes/osszegzes reviewed.

## Phase 09

### ILP-09-01 — Ajánlási motor és prioritás

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-08-09 · **Decisions:** 7.1–5,12–14,20–23
- **Description:** Helyi determinisztikus szabályok és konfliktusprioritás, három legfontosabb, kategória, severity, low/medium/high confidence, forrásadat, indoklás.
- **Acceptance:** Biztonsági korlát megelőzi progressziót; hiányos adatnál nem magas bizonyosság; nincs külső AI.
- **Implementation:** Local deterministic rule engine (no AI, no network): safety (excluded/incompatible planned exercise with replacement, equipment setup hint, non-loadable planned weight, free-text discomfort review), recovery (one fatigue signal), data quality (missing RIR), progress (double progression with plan patch, stagnation with optional swap), volume vs own targets, schedule, cycle review; priority ordering with suppression explained; category, severity, low/medium/high confidence, source sessions and Hungarian rationale; top 3 in the UI.
- **Tests:** Vitest (coach.test.ts): no data → no advice; progression patch 70 → 72,5 kg; exclusion outranks and suppresses progression; missing RIR never high confidence; discomfort is low-confidence, non-diagnostic, no patch; non-loadable 71 kg flagged before volume advice.
- **Manual verification:** 2026-12-21 agent: /tovabbiak/iron-coach reviewed in headless Chrome on both viewports, dark/light. No real iPhone test.
- **Known limitations:** Thresholds are assumptions (E-47).

### ILP-09-02 — Ajánlás életciklusa

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-09-01 · **Decisions:** 7.15–19,21,34,36
- **Description:** Előnézet old/new diff, elfogadás/elutasítás/halasztás, opcionális ok, rövid undo, accepted history, elutasítás fingerprint, előtte/utána összevetés.
- **Acceptance:** Elutasított nem ismétlődik releváns új adat nélkül; csak elfogadott látszik; történeti ajánlás változatlan.
- **Implementation:** Preview with before/after and plan-metric diff; accept (new plan version) / defer (1/3/7 days) / dismiss (optional reason); immediate undo while the created version is current; visible history shows accepted only; dismissal kept as internal fingerprint log; before/after performance comparison (best estimated 1RM) on accepted exercise advice; stored content never rewritten, only status.
- **Tests:** Vitest: nothing written before a decision; accept → new version with 72,5 kg; undo restores 70 kg and status 'undone' with unchanged content; dismissed hidden, new data → new fingerprint → visible; deferred returns on its date. UI: accept → 'Elfogadva: a terv 2. verziója készült' → Visszavonás; dismiss with reason hides it; Elfogadottak empty; developer log shows 'dismissed 1'.
- **Manual verification:** 2026-12-21 agent: lifecycle exercised in the UI test and reviewed in headless Chrome.

### ILP-09-03 — Kontextusfüggő felismerések

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-09-02 · **Decisions:** 7.22–30
- **Description:** Edzés előtt/közben/után, hét/ciklus; kihagyott gyakorlat, pihenő eltérés, időkeret túllépése, sorrend trend, fájdalom szöveg; cél csak ciklus végén.
- **Acceptance:** Nem figyelmeztet időkeret előtt; nem diagnosztizál; sorrend csak elég összehasonlítható adatnál.
- **Implementation:** Context recognitions: before (start screen shows relevant advice for the day, recovery suggestion), during (next-set hint from previous set deviation, time-limit notice only after it is exceeded), after (summary next-time suggestion), week (volume, skipped exercises, rest deviation, order trend, time limit), cycle (review only after a cycle ended); discomfort text never diagnosed; order only with 3 comparable sessions.
- **Tests:** Vitest: time-limit advice absent when under the limit, present after 2 overruns; order needs 3 identical sessions; skipped exercise detection; next-set hint −5 % / +1 step / none.
- **Manual verification:** 2026-12-21 agent: start-screen advice and workout hints reviewed in headless Chrome.
- **Known limitations:** Day matching for recognitions uses the day label.

### ILP-09-04 — Iron Coach felület és szimulátor

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-09-03 · **Decisions:** 7.1–5,12,32–35,8.8
- **Description:** Ajánlási központ kezdőlapról és Továbbiakból; három fő ajánlás, detail számítások; tervezett volumen/gyakoriság/idő/RIR diff; fejlesztői napló.
- **Acceptance:** Elfogadás előtt nincs write; szimuláció nem biológiai előrejelzés; csak in-app jelzés.
- **Implementation:** Iron Coach centre (Továbbiak and home card): top 3 + more, details with calculations, sources and suppressed advice; simulator diff of weekly direct sets, frequency, estimated minutes and average target RIR (not a biological forecast); developer log of all rule outputs and decisions; in-app only; global switch respected everywhere.
- **Tests:** Vitest: simulator diff lines and 'no change' text; UI: preview text 'nem biológiai előrejelzések'.
- **Manual verification:** 2026-12-21 agent: home card and coach page reviewed.

### ILP-09-05 — Kereshető tudástár

- **Status:** Completed · **Priority:** P2 · **Depends on:** ILP-09-04 · **Decisions:** 7.31,8.27
- **Description:** Magyar RIR, progresszió, mezociklus, volumen stb.; info ikonok; szakmai tartalom ellenőrzött forrással.
- **Acceptance:** Kereshető offline; információs ikon releváns cikkhez vezet; nincs egészségügyi diagnózis.
- **Implementation:** Offline searchable knowledge base (11 Hungarian articles: RIR, double progression, mesocycle, deload, volume, estimated 1RM, rest, frequency, return after a break, stagnation, Iron Coach) with verified literature sources, an 'app defaults' section and a no-medical-advice note; info icons on Methodology, Cycles, Exercise graphs, Muscles and Iron Coach link to the matching article.
- **Tests:** UI: search 'tartalék' finds the RIR article, article page shows the disclaimer; visual-check covers /tovabbiak/tudastar and /tovabbiak/tudastar/rir.
- **Manual verification:** 2026-12-21 agent: citations checked by web search on 2026-12-21; pages reviewed in headless Chrome.
- **Known limitations:** Content is a concise summary; the owner should review the wording.

## Phase 10

### ILP-10-01 — Kezdőlap és kártyák

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-09-05 · **Decisions:** 8.13–18
- **Description:** Következő edzés első, heti naptár, aktuális ciklus, fő statok, regeneráció, ajánlások, testsúly, mérföldkövek; ki/be és sorrend.
- **Acceptance:** Sorrend mentett; nincs üdvözlő filler; next workout gomb egyértelmű.
- **Implementation:** Home page built from a fixed card catalogue: next workout (always first, one clear start/continue button), quick log, week calendar with real day statuses, mesocycle, weekly key stats, last recovery check-in, Iron Coach top 3, bodyweight with 7-day average, milestones and recent records; edit mode to hide/show and move cards; order and visibility saved in synced preferences; no welcome filler.
- **Tests:** Vitest: order resolution (next first, unknown keys dropped, missing appended), moveCard cannot pass the fixed first card; UI: hide 'Mezociklus', move 'Iron Coach' to second place, state persisted after a restart.
- **Manual verification:** 2026-12-22 agent: home reviewed in headless Chrome, 430×932 and 1440×900, dark/light. No real iPhone test.

### ILP-10-02 — Gyors naplózás és menük

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-10-01 · **Decisions:** 8.8–12,16
- **Description:** Edzés, testsúly, étkezés, folyadék, aktivitás gyors művelet; Fejlődés aloldal fizikai adatok; Továbbiak linkek.
- **Acceptance:** Két érintéssel elérhető fő napló; gyakorlatkönyvtár és coach külön elérhető.
- **Implementation:** Quick logging from the home card and a header '+' sheet available on every page: workout, weight (saved in the sheet), meal, water +250/+500 ml (one tap), activity; nutrition tabs deep-linkable; physical data under Fejlődés (Test, Fotók, Heti összegzés); catalogue, Iron Coach, knowledge base and settings reachable from Továbbiak and the desktop rail.
- **Tests:** UI: header '+' → '+250 ml' saves water (2 taps); '+' → 'Testsúly' → value → Mentés saves today's weight.
- **Manual verification:** 2026-12-22 agent: quick log sheet reviewed on the iPhone viewport.

### ILP-10-03 — Egyszerű/haladó beállítások

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-10-02 · **Decisions:** 8.25–28,9.20,27
- **Description:** Kategóriás settings; rövid kihagyható onboarding; account, sync, export/import, theme és rule config; diszkrét állapot.
- **Acceptance:** Nincs email link vagy projektkulcs mező; onboarding kihagyása nem generál fiktív adatot.
- **Implementation:** Categorised settings (Megjelenés, Edzés, Értesítések, Adatok és szinkron, Alkalmazászár, Fiók, Első lépések) with an 'advanced' switch for Haladó (rules, developer log) and logo comparison; short skippable first-steps guide on the home page; discreet sync status unchanged; no e-mail link or project-key fields.
- **Tests:** UI: skipping the guide leaves every local table empty (all tables counted); settings have no e-mail input and no key/URL field; advanced switch reveals Haladó; shell test updated.
- **Manual verification:** 2026-12-22 agent: settings reviewed on both viewports.

### ILP-10-04 — Értesítések és mérföldkövek

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-10-03 · **Decisions:** 7.33–34,8.29–30,9.32
- **Description:** Olvasott/olvasatlan inbox; heti és releváns edzés előtti coach; opcionális edzés/testsúly reminder push ahol támogatott; PR ünneplés.
- **Acceptance:** Nincs hang/rezgés timer; push opt-in és kikapcsolás; permission denied nem akadály.
- **Implementation:** Read/unread inbox with bell badge (deduplicated by key), mark one/all read, deep links; derived notifications for records, reached milestones, weekly Iron Coach summary, pre-workout Iron Coach and weekly weigh-in, each switchable; optional system notifications (opt-in, silent) via the service worker with click-to-open; permission denied or unsupported is reported and the app keeps working; record celebration on the workout summary; rest timer stays silent.
- **Tests:** Vitest: write-once per key, kind switches, defaults; UI: weigh-in reminder appears as 1 unread, opening it marks it read and navigates; push switch in an unsupported environment shows the fallback message.
- **Manual verification:** 2026-12-22 agent: inbox reviewed in headless Chrome.
- **Known limitations:** System notifications only while the app runs or when opened; scheduled background push needs a server-side sender (not in scope, E-53).
- **Outstanding:** Optional later: server-side push sender if desired (would need approval for any new service).

### ILP-10-05 — Mozgás, hozzáférhetőség, polish

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-10-04 · **Decisions:** 8.2,19–24
- **Description:** Látványos, de rövid állapotanimációk, reduced motion; 16px input, kontrast, billentyűzet, safe area, kompakt fix sűrűség.
- **Acceptance:** Nincs input zoomot okozó font; fókusz látszik; animáció nem blokkol pipálást.
- **Implementation:** Short state animations (tick pop, record celebration, ring) that never block input and disappear under reduced motion; 16 px inputs, visible focus ring, 44 px targets, safe-area paddings and fixed compact density checked on every route by visual-check; inline onboarding links enlarged to 44 px.
- **Tests:** visual-check: input-font-16px, focus-visible, touch-targets on all routes (see report); animations are CSS-only on non-interactive decoration.
- **Manual verification:** 2026-12-22 agent: keyboard focus and motion reviewed in headless Chrome; reduced-motion path is the global CSS rule.
- **Known limitations:** VoiceOver/real-device check not performed.

## Phase 11

### ILP-11-01 — CI és automatikus éles deployment

- **Status:** Review · **Priority:** P0 · **Depends on:** ILP-10-05 · **Decisions:** 9.34–46
- **Description:** Privát GitHub, Vercel free feltételek, main auto deploy; CI lint/typecheck/unit/integration; elkülönített disposable helyi teszt, nem éles DB.
- **Acceptance:** Sikeres main build deploy; teszt nem ér éles adathoz; hibás CI nem kerül mainre (branch védelem vagy helyi gate).
- **Implementation:** CI (.github/workflows/ci.yml): verify job + database job with a disposable postgres:16 service; local pre-push gate (.githooks/pre-push); vercel.json; Production-only env vars documented so Preview never reaches production; step-by-step guide docs/setup/ELESITES_HU.md §3–4.
- **Tests:** Workflow YAML parsed; both jobs' commands executed locally (database job emulated over TCP with ILP_TEST_PG): green. Not executed on GitHub/Vercel (D-11: agent must not connect).
- **Manual verification:** Owner: first push → both CI jobs green; Vercel production deploy from main.
- **Known limitations:** GitHub Free private repo: no branch protection; the local pre-push hook is the gate.
- **Outstanding:** Awaiting owner's first push and deploy.

### ILP-11-02 — Éles OTP és RLS kézi ellenőrzés

- **Status:** Review · **Priority:** P0 · **Depends on:** ILP-11-01 · **Decisions:** 9.7–13,40–42
- **Description:** Fiók, OTP sablon/kód, 429, session refresh, saját adatok, jogosulatlan hozzáférés, privát foto, alkalmazászár ellenőrzése.
- **Acceptance:** Kézi desktop smoke sikeres; RLS helyi integrációs fixture bizonyítja cross-owner tiltást; élő teszt nem módosít régi adatot.
- **Implementation:** Live manual checklist (15 steps: OTP code only, wrong code, rate limit, non-owner refused, sync, session refresh, offline, private photo + public URL denied, app lock, backup roundtrip, redacted error log) in ELESITES_HU.md §5; read-only SQL checks supabase/checks/live_readonly_checks.sql.
- **Tests:** Cross-owner RLS denial proven by tests/db with two fixture owners on a disposable PostgreSQL 16; the read-only check SQL runs in test:db and all 8 expectations hold; every statement asserted SELECT-only.
- **Manual verification:** Owner must run §5 on the live deployment; not performed by the agent.
- **Known limitations:** No real-device iPhone test performed by the agent.
- **Outstanding:** Owner live smoke pending.

### ILP-11-03 — Cutover, tiszta indulás

- **Status:** Review · **Priority:** P0 · **Depends on:** ILP-11-02 · **Decisions:** 9.21–23
- **Description:** Új PWA váltja fel a régi appot a működő alapok elérhetőségekor; nincs import; meglévő Supabase új Pro üres táblák; rollback leírás.
- **Acceptance:** Első bejelentkezés üres napló; régi táblák nem töröltek; kézi ellenőrzés dokumentálva.
- **Implementation:** Cutover documented (ELESITES_HU.md §6): new pro schema only, old tables untouched unless the owner deletes them (D-11/D-18), PWA reinstall on domain change, rollback via Vercel promote / additive migrations / JSON backup (§7).
- **Tests:** Empty-start covered by existing tests (fresh owner DB shows empty log); migrations are additive (check:migrations).
- **Manual verification:** Owner: first login shows an empty log; record cutover date.
- **Known limitations:** No import of old data (by decision).
- **Outstanding:** Owner cutover pending.

### ILP-11-04 — Végső ellenőrzés és dokumentáció

- **Status:** Completed · **Priority:** P1 · **Depends on:** ILP-11-03 · **Decisions:** 9.38–46
- **Description:** Desktop smoke, offline/reload, backup roundtrip, hiba log redakció, költségellenőrzés, teljes ticket nyomon követés.
- **Acceptance:** Unit/integration zöld; manuális elfogadás rögzítve; iPhone valódi eszköz nem kötelező, kockázat dokumentált.
- **Implementation:** Redacted local error log (src/lib/diagnostics.ts, Adatkezelés → Hibanapló), global error capture, final docs (README, SETUP_GUIDE link, ELESITES_HU.md, DECISION_LOG E-55..58), version 1.0.0, Phase 11 report.
- **Tests:** See docs/phase-11/PHASE_11_REPORT_HU.md for the executed gate results.
- **Manual verification:** Agent headless-Chrome visual check (D-14).
- **Known limitations:** Real-device iPhone test not performed; risk documented in the report.

## Phase 12

### ILP-12-01 — Apple Health megvalósíthatóság

- **Status:** Completed · **Priority:** P3 · **Depends on:** ILP-11-04 · **Decisions:** 9.28–29
- **Description:** Vizsgáld a PWA/natív lehetőségeket, jogosultságokat, költséget; testsúly/testösszetétel/lépés/alvás/aktivitás read import.
- **Acceptance:** Döntési dokumentum, nincs implementáció vagy ígéret amíg jóvá nem hagyott.
- **Implementation:** Decision document docs/feasibility/APPLE_HU.md: HealthKit only from native apps; options A–D with cost/risk; recommended free path Shortcuts export → in-app import. No implementation, no promise.
- **Tests:** Documentation-only ticket; sources verified by web search 2026-12-22.
- **Manual verification:** Owner decides on option A.
- **Outstanding:** Owner approval needed before any implementation.

### ILP-12-02 — Apple Watch és widget spike

- **Status:** Blocked · **Priority:** P3 · **Depends on:** ILP-12-01 · **Decisions:** 9.30–31
- **Description:** Pihenőidő, sorozatkezelés, következő edzés/ciklus/gyorsindítás; platformkorlát és ingyenes költség vizsgálat.
- **Acceptance:** Támogatási mátrix és prototípus-terv; blokkolt ha natív vagy fizetős megoldás nincs elfogadva.
- **Implementation:** Support matrix and prototype plan in docs/feasibility/APPLE_HU.md §3.
- **Tests:** Documentation-only.
- **Known limitations:** Watch app, widgets and Live Activities require a native app; stable install needs the 99 USD/yr Apple Developer Program.
- **Outstanding:** Blocked per AC: native/paid solution not approved.
