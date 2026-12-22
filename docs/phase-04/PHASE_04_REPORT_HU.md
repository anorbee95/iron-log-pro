# Phase 04 – fázisjelentés

Dátum: 2026. 12. 21. · Archívum: `Iron_Log_Pro_Phase_04.zip`

## 1. Vezetői összefoglaló
Elkészült az edzéstervszerkesztő:
- **profil és célok**, izomprioritásokkal;
- **tervek kezelése:** üres terv vagy Upper/Lower sablon, másolás, aktiválás, archiválás;
- **nap- és gyakorlatszerkesztő:** sorozatonkénti célokkal és szuperszettel;
- **változatlan verziók** azonnali visszavonással;
- **ütemezés:** sorrend szerint vagy fix napokon, kihagyással;
- **időbecslés és tervellenőrzés:** jóváhagyásos rövidítési javaslattal.

A kezdőlap már a valódi következő edzést mutatja.

## 2. Kész ticketek
ILP-04-01 … ILP-04-07 – mind **Completed** (összesen 28 Completed).

## 3. Hátralévő ticketek
45 Planned, 2 Deferred.

## 4. Megvalósított funkcionalitás
- **Profil:** magasság, születési év, tapasztalat, négy cél, céltestsúly és céldátum, edzésidő, kerülendő mozgásminták és megjegyzés, izomprioritás heti sorozatcéllal. Minden mező opcionális, és mindegyik eljut a generátorhoz.
- **Szerkesztő:**
  - munka- és bemelegítő sorozatok, ismétléstartomány, RIR-cél, pihenő (alapból 2:30, átírható), tervezett súly a terhelési módnak megfelelő felirattal;
  - sorozatonkénti célok, jegyzet;
  - sorrend, másolás, törlés; a szuperszett pontosan két egymást követő gyakorlat, és egyben mozog.
- **Mentés:** minden mentés új, nem módosítható verzió, azonnal visszavonható. A mentetlen szerkesztést az eszköz újratöltés után is visszaállítja.
- **Ütemezés:** a kihagyott nap lezártnak számít, de nem teljesítésnek. A spontán edzés nem lépteti a tervet.
- **Tervellenőrzés:**
  - jelzi, ha egy gyakorlat a felszereléseddel nem végezhető el, ki van zárva, vagy kerülendő mozgást tartalmaz; ilyenkor egy kattintással kompatibilis gyakorlatra cserélheted;
  - jelzi az időkeret túllépését, és rövidítési javaslatot ad, amely csak a jóváhagyásodra mentődik;
  - mutatja a heti közvetlen és közvetett sorozatszámot, a prioritás- és gyakoriságeltéréseket, a nyomó-húzó arányt és a regenerációs kockázatot.

## 5. Változott fájlok (főbb)
`src/domain/program/*`, `src/domain/profile/*`, `src/features/plans/*`, `src/features/profile/*`, `src/app/data/usePlans.ts`, `src/ui/components/number-field.tsx`, `src/data/local/store.ts` (atomikus kötegírás), `supabase/migrations/20261221130000_pro_plans_without_cycle.sql`, `scripts/check-migrations.mjs`, `scripts/visual-check.mjs`, tesztek, dokumentáció.

## 6. Előkészített migrációk
**Új:** `20261221130000_pro_plans_without_cycle.sql`. Adatot nem töröl: egy kötelező mezőt opcionálissá tesz, és egy új oszlopot ad hozzá. Idempotens; helyben kétszer lefuttattam. Összesen 6 migráció vár a futtatásodra, a sorrendet a SETUP_GUIDE_HU tartalmazza.

## 7. Tényleges tesztek (2026. 12. 21.)
- typecheck OK · lint OK
- Vitest: **162/162 sikeres**
- `test:db`: 15/15 sikeres
- build OK, a bundle-ben nincs titok
- `visual-check`: **305 ellenőrzés, 0 hiba**, köztük a tervszerkesztő is: sablonból létrehozva, mobilon és desktopon, sötét és világos témával
- Közben javított hibák:
  - **Lassú mentés:** egy tervmentés kb. 100 külön tranzakció volt. Most egyetlen atomikus tranzakció: vagy az egész verzió mentődik, vagy semmi.
  - **Levágott gyakorlatnevek** mobilon.
  - **Ingadozó tesztek:** egy időzítési hiba a tesztben; emellett a tiszta ZIP-ből futtatva egy felületi teszt kb. tízből egyszer elbukott párhuzamos terhelés alatt. Az aszinkron várakozási időt 1-ről 5 másodpercre emeltem; utána a teljes csomag hatszor egymás után hiba nélkül lefutott.

## 8. Korlátok és kockázatok
Az időbecslés és a tervellenőrzés küszöbei mérnöki feltételezések. Az alkalmazás ezt jelzi is; valós naplók alapján pontosítom őket.

## 9. Teendők tőled
Nincs.

## 10. Archívum
`Iron_Log_Pro_Phase_04.zip`

## 11. Következő fázis
Phase 05 – Mezociklus és edzésmotor.
