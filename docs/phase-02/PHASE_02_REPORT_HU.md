# Phase 02 – fázisjelentés

Dátum: 2026. 12. 21. · Archívum: `Iron_Log_Pro_Phase_02.zip`

## 1. Vezetői összefoglaló
Elkészült a teljes adatréteg:
- **Adatbázis:** 33 táblás Pro adatmodell, öt idempotens migrációval.
- **Belépés:** OTP-kódos belépés, csak a tulajdonos fiókjával.
- **Alkalmazászár:** opcionális, eszközalapú.
- **Offline működés:** tulajdonosonként elkülönített IndexedDB és idempotens, rekordszintű last-write-wins szinkron.
- **Állapot és mentés:** szinkronállapot-jelző, valamint verziózott mentés és visszaállítás.

Supabase nélkül az app „helyi módban” teljesen működik.

## 2. Kész ticketek
ILP-02-01 … ILP-02-07 – mind **Completed**. Az éles OTP- és RLS-próba a roadmap szerint az ILP-11-02 feladata.

## 3. Hátralévő ticketek
61 Planned, 2 Deferred.

## 4. Megvalósított funkcionalitás
- **Adatmodell egy helyen** (`model.ts`): ebből generálódik az SQL és a TypeScript-típus is. A `verify` hibát jelez, ha a kettő eltér.
- **Szerver:**
  - jogosultság: csak a tulajdonosi listán szereplő fiók fér hozzá; RLS mind a 33 táblán; törlési jog nincs, csak „tombstone”;
  - szinkron: idempotens feltöltés rekordszintű LWW-vel és tulajdonoshoz kötött idegen kulcsokkal;
  - szabályok: órahiba-szabály és csak aznapi edzésjavítás;
  - fotók: privát fotó-bucket.
- **Kliens:**
  - a rekord és a hozzá tartozó szinkronbejegyzés egy tranzakcióban mentődik, így mentett adat nem veszhet el;
  - az elutasított módosítás félrekerül, de az eszközön megmarad;
  - újrapróbálkozás növekvő várakozással.
- **Belépés:** e-mail-kód, magyar hibaüzenetek, újraküldési visszaszámláló. Nem tulajdonos fiók azonnal kilép. Lejárt munkamenetnél az adatok elérhetők maradnak, a feltöltés vár. Kijelentkezéskor figyelmeztetés jelenik meg a feltöltetlen módosításokról.
- **Adatkezelés oldal:** szinkronállapot, kézi szinkron, tartós tárolás kérése, JSON-mentés, előnézetes és atomikus visszaállítás (előtte automatikus mentés), kijelentkezés.

## 5. Változott fájlok (főbb)
`src/data/**` (schema, local, sync, remote, backup), `src/app/auth/**`, `src/app/lock/**`, `src/app/data/**`, `src/app/AppRoot.tsx`, `src/features/data/**`, `src/features/settings/LockSettings.tsx`, `supabase/migrations/*` (5 fájl), `scripts/generate-schema.mjs`, `tests/db/**`, `docs/architecture/SYNC.md`, SETUP_GUIDE_HU, DECISION_LOG, tracking.

## 6. Előkészített migrációk (sorrendben, a Te futtatásodra vár)
1. `20261221120000_pro_schema_and_owner_gate.sql`
2. `20261221120100_pro_sync_infrastructure.sql`
3. `20261221120200_pro_core_tables.sql` (generált)
4. `20261221120300_pro_sync_rpc.sql` (generált)
5. `20261221120400_pro_storage_photos.sql`

## 7. Tényleges tesztek (2026. 12. 21., tiszta `npm ci` után)
- typecheck OK · lint OK
- verify: titokkeresés tiszta (72 fájl), migrációs ellenőrzés OK (5 fájl), séma naprakész, tracking rendben
- Vitest: **113/113 sikeres**. 15 teszt átugorva, mert azokhoz adatbázis kell; ezeket külön futtattam (következő pont).
- `npm run test:db` eldobható helyi PostgreSQL 16-on: **15/15 sikeres**. A migrációk kétszer futottak le hiba nélkül.
- build OK, bundle-titokkeresés tiszta
- `visual-check`: 187 ellenőrzés, 0 hiba (8 útvonal × 2 nézet × 2 téma, PWA offline)
- A belépési képernyőt elérhetetlen szerverrel is kipróbáltam: a magyar offline-hibaüzenet megjelent, az e-mail-cím nem került tárolásra.
- Az ellenőrzés közben javítottam három hibát:
  - hálózati hibánál a belépési mező tévesen „hibás” jelölést kapott;
  - a fájlválasztó angol feliratú volt;
  - a migrációs ellenőrző tévesen jelezte az `IS DISTINCT FROM` kifejezést.

## 8. Korlátok és kockázatok
- Valódi Supabase-zel nem teszteltem, mert a Docker itt nem fut. A helyi PostgREST letöltését az automatikus jogosultság-ellenőrzés letiltotta, ezért a supabase-js → PostgREST → SQL útvonal végponttól végpontig nem futott. A két oldalt külön teszteltem; az élő ellenőrzés az ILP-11-02-ben lesz.
- Face ID / Touch ID valódi eszközön nincs kipróbálva.
- A JS-csomag a supabase-js miatt 224 kB gzip-pel. A 10. fázisban útvonalanként bontom.
- A szinkron egy ritka szélső esete (3 másodpercnél hosszabb feltöltési tranzakció) dokumentált kockázat.

## 9. Teendők tőled
- **B-01** (élesítés előtt): megtartod-e a régi projektet, vagy jóváhagysz-e egy ingyenes SMTP-t.
- **Logóválasztás** (nem blokkoló).
- Élesítéskor: a migrációk futtatása, a `pro` séma felvétele az Exposed schemas közé, majd a tulajdonos UUID beírása (útmutató, 4–5. pont).

## 10. Archívum
`Iron_Log_Pro_Phase_02.zip`

## 11. Következő fázis
Phase 03 – Gyakorlatkatalógus és felszerelés.
