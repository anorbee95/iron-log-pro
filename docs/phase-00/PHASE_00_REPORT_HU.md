# Phase 00 – fázisjelentés

Dátum: 2026. 12. 21. · Archívum: `Iron_Log_Pro_Phase_00.zip`

## 1. Vezetői összefoglaló
A 0. fázis a döntéseid szerint lezajlott: nem volt élő audit, a Supabase-projektet üresnek tekintem, az új táblák külön `pro` sémába kerülnek, és GitHubhoz, Vercelhez és Supabase-hez nem nyúltam. Elkészült a feltételezésalapú alapállapot, a tiszta indulás, átállás és visszaállítás terve, a free tierek ellenőrzése, az összekötési útmutató, valamint egy automatikus migrációs biztonsági ellenőrző és a 75 ticket nyilvántartása. Az OTP-kódos belépéshez a 2. fázis előtt döntened kell (B-01).

## 2. Kész ticketek
- ILP-00-02 Tiszta indulás és cutover terv – **Completed**
- ILP-00-03 Költség és függőségek ellenőrzése – **Completed**
- ILP-00-01 Audit és baseline – **Review**: a „repo és projekt azonosítva” feltétel a döntésed alapján elmaradt. A Completed státuszhoz kérem, hagyd jóvá a módosított elfogadási feltételt.

## 3. Hátralévő ticketek
72 ticket: 70 Planned, 2 Deferred (12. fázis). Részletek: `docs/DEVELOPMENT_REPORT.md`.

## 4. Megvalósított funkcionalitás
- `scripts/check-migrations.mjs` (`npm run check:migrations`). Elutasítja a DROP, TRUNCATE, DELETE és RENAME utasítást, az anon/public grantot, a `pro` sémán kívüli DDL-t és írást, valamint a régi táblák olvasását. Kivételt csak dátummal ellátott, tulajdonosi jóváhagyási jelölés enged.
- `scripts/render-report.mjs` (`npm run check:tracking`, `npm run report`): validálja a tracking fájlt (75 ticket, érvényes státuszok, függőségek). Nem engedi a Completed státuszt rögzített ellenőrzés nélkül, és ebből generálja a riportot.
- `npm run verify`: a fenti két ellenőrzés és a tesztek együtt.

## 5. Módosított és új fájlok
CLAUDE.md, README.md, package.json, package-lock.json, .gitignore, .env.example, docs/DECISION_LOG.md, docs/DEVELOPMENT_REPORT.md, docs/phase-00/* (PLAN, BASELINE_AUDIT, CLEAN_START_AND_CUTOVER, COST_AND_DEPENDENCIES, ez a jelentés), docs/setup/SETUP_GUIDE_HU.md, docs/spec/* (az eredeti csomag változatlan másolata), scripts/*, tests/*, tracking/tickets.json, supabase/migrations/.gitkeep.

## 6. Előkészített adatbázis-migrációk
Nincs (a 2. fázisban készülnek). A tesztfixture (`tests/fixtures/valid_pro_migration.sql`) csak minta, nem éles migráció.

## 7. Tényleges tesztek
- `npm ci` → 37 csomag, sikeres.
- `npm run verify` → check:migrations: „no migration files – nothing to check” (exit 0); check:tracking: „valid, report up to date”; Vitest: 2 tesztfájl, **22/22 sikeres**.
- A CLI kézi próbája hibás mintán: 2 hibát jelzett, exit 1.
- A mintamigráció egy eldobható, helyi PostgreSQL 16-on (szimulált auth/storage sémával) hiba nélkül lefutott.
- Titokkeresés a repóban: nincs találat.
- typecheck, lint, build: **nem alkalmazható** (még nincs alkalmazáskód), ezért nem jelölöm sikeresnek.

## 8. Ismert korlátok és kockázatok
- **B-01:** új, ingyenes Supabase-projektben (2026. június 3. után) az e-mail-sablon saját SMTP nélkül nem szerkeszthető, így OTP-kód sem küldhető. A beépített küldő óránként 2 e-mailt enged, és csak csapattagoknak küld.
- **R-01:** az ingyenes projekt egy hét inaktivitás után szünetel. Az app offline tovább működik, de a szinkron addig hibát jelez.
- **R-02:** a GitHub Free privát repóban nincs ágvédelem, ezért push előtt kézzel kell futtatni a `npm run verify` parancsot.
- **R-03:** a TypeScript 7 eszközkompatibilitását az 1. fázisban ellenőrzöm; szükség esetén régebbi verzióra váltok.
- A migrációs ellenőrző reguláris kifejezésekkel dolgozik, nem teljes SQL-elemző. A szimulált auth séma nem azonos a Supabase-zel.
- Valódi iPhone-on nem teszteltem.

## 9. Teendők tőled
1. Hagyd jóvá az ILP-00-01 módosított elfogadási feltételét.
2. Döntsd el a B-01-et: megtartod-e a meglévő, június 3. előtt létrehozott projektet (csak a tartalmát törlöd), és/vagy jóváhagysz-e egy ingyenes SMTP-szolgáltatót.
3. Vedd tudomásul az R-01-et és az R-02-t, vagy kérj más megoldást.
4. Ha a régi adatokból bármi kellhet, a törlés előtt exportáld őket (útmutató, 2. lépés).

## 10. Letölthető archívum
`Iron_Log_Pro_Phase_00.zip`: teljes projekt, `node_modules`, `.env` és `.git` nélkül.

## 11. Javasolt következő fázis
Phase 01 – Alapok és design system (ILP-01-01 … ILP-01-04): React/TS/Vite projektváz, arculat és három logókoncepció, mobil és desktop keret, telepíthető PWA.
