# Phase 06 – fázisjelentés

Dátum: 2026. 12. 21. · Archívum: `Iron_Log_Pro_Phase_06.zip`

## 1. Vezetői összefoglaló
Elkészült az edzésnapló. Az edzés egy gombbal indul, és teljesen offline működik.
- **Sorozatbevitel:** súly és ismétlés −/+ gombbal vagy közvetlen beírással; RIR-gyorsválasztó, a bukás külön jelölhető.
- **Bemelegítés:** gyakorlatonként javasolt, csak összerakható súlyokkal, és nem számít munkavolumennek.
- **Pihenőidő:** egysoros sáv −15 / +15 / Stop gombokkal. Lejáratkor eltűnik, hangot és rezgést nem ad, háttérből visszatérve is helyes.
- **Mentés:** az edzés minden mozdulata azonnal mentődik az eszközön, újraindítás után ugyanott folytatható.
- **Lezárás:** összefoglaló készül, és a rögzített sorozatok csak az elvégzés napján javíthatók.

## 2. Kész ticketek
ILP-06-01 … ILP-06-08 – mind **Completed** (összesen 44 Completed).

## 3. Hátralévő ticketek
29 Planned, 2 Deferred.

## 4. Megvalósított funkcionalitás
- **Indítás:**
  - a kezdőlapon és az Edzés oldalon egy gombbal;
  - opcionális előnézet és állapotfelmérés (energia, alvás, izomláz, stressz);
  - könnyített nap választható; deload héten a csökkentés automatikus;
  - a célértékek és a ténylegesen rögzített adatok külön tárolódnak; az előző munkasúly külön látszik;
  - a motor súlyjavaslatot ad, de csak koppintásra alkalmazza.
- **Spontán edzés:** üresen, egy tervnap sablonjából vagy egy korábbi edzés másolataként indítható. Nem lépteti a tervet.
- **Fókusznézet:**
  - mindig az aktuális gyakorlat van nyitva, a teljesítés után automatikusan jön a következő sorozat;
  - a gyakorlatok sorrendje állítható, a szuperszett-pár együtt mozog;
  - gyakorlat cserélhető (csak erre az edzésre, vagy kérésre új tervverzióval a tervben is), kihagyható, és új gyakorlat is felvehető;
  - a szuperszettben a két gyakorlat felváltva jön, pihenő csak a pár után indul;
  - a naplósorokban nincs kép.
- **Sorozatok:**
  - a „Kész” egyetlen mentésben rögzíti a sorozatot és indítja a pihenőt;
  - teljesített sorozat csak megerősítés után törölhető; azonnal javítható vagy újranyitható;
  - a RIR üresen is maradhat;
  - egyoldalas gyakorlatnál egy közös ismétlésszám van.
- **Idők:**
  - a pihenő akkor mérődik, ha a következő sorozatot a „Stop” vagy a „Kezdés” gombbal indítod; egyébként ismeretlenként tárolódik, nem nullaként;
  - az edzésidőből a szünetek levonódnak.
- **Lezárás:**
  - a hiányos edzés csak megerősítéssel zárható le, és részlegesként mentődik; a hiányzó sorozat nem számít teljesítettnek;
  - opcionális értékelés (fáradtság, közérzet, jegyzet);
  - az összefoglaló mutatja az időt, a volument, a mért és az ismeretlen pihenőket, gyakorlatonként az előző edzéssel való összevetést és a rekordokat (az első alkalom nem rekord);
  - a következő edzésre adott javaslat csak tájékoztató, nem alkalmazódik.
- **Javítás:** csak az elvégzés napján lehetséges. Visszadátumozott edzés nincs, és a szerver is elutasítja a más napi írást.

## 5. Változott fájlok (főbb)
`src/domain/workout/{draft,build,warmup,finish,summary}.ts`, `src/app/data/useWorkout.ts`, `src/features/workout/{WorkoutPage,StartScreen,ActiveWorkout,SummaryPage,controls}.tsx`, `src/ui/components/sheet.tsx`, `src/data/local/store.ts` (helyi draft és atomikus lezárás), `src/domain/equipment/inventory.ts`, HomePage, routes, AppShell (frissítéstartás edzés közben), `scripts/visual-check.mjs`, tesztek, DECISION_LOG (E-28…E-33), tracking.

## 6. Előkészített migrációk
Nincs új (összesen 6, változatlan).

## 7. Tényleges tesztek (2026. 12. 21., tiszta `npm ci` után)
- typecheck OK · lint OK
- Vitest: **205 sikeres** (háromszor egymás után); 15 kihagyva – ezek az adatbázistesztek, amelyek a `test:db` alatt futnak
- `test:db`: 15/15 sikeres
- build OK; a bundle-ben nincs titok
- `visual-check`: **391 ellenőrzés, 0 hiba** (új: az edzés headless Chrome-ban: indítás, sorozat lezárása, pihenősáv, 44 px-es érintési célok, nincs kép a naplósorokban, elvetés)
- Új tesztek: 17 doménteszt (`workout.test.ts`) és 2 felületi teszt (`phase06.test.tsx`). Ez utóbbi folyamat lefedi az újraindítás utáni folytatást, illetve az egy gombos indítást a kezdőlapról.
- Javított hibák:
  - A szuperszettben a második gyakorlat után nem az első jött; most felváltva jönnek.
  - A pihenősáv az első másodpercben 2:31-et mutathatott.
  - A tartalom nélkül lezárt sorozat sora üres volt.

## 8. Korlátok és kockázatok
- A bemelegítési arányok mérnöki feltételezések (E-28).
- A pihenő csak a „Stop” vagy a „Kezdés” gombbal mérhető (E-29).
- A háttérből visszatérést csak a határidő-alapú tesztek és az asztali Chrome igazolják; valódi iPhone-on nem teszteltem.
- A javaslatok jóváhagyása és előzményei a 9. fázisban jönnek.

## 9. Teendők tőled
Nincs.

## 10. Archívum
`Iron_Log_Pro_Phase_06.zip`

## 11. Következő fázis
Phase 07 – Statisztika és rekordok.
