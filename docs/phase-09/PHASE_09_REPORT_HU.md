# Phase 09 – fázisjelentés

Dátum: 2026. 12. 21. · Archívum: `Iron_Log_Pro_Phase_09.zip`

## 1. Vezetői összefoglaló
Elkészült az Iron Coach és a tudástár.
- **Iron Coach:** helyi, determinisztikus szabálymotor; külső mesterséges intelligenciát és hálózatot nem használ. A javaslatok prioritás szerint rendezettek, és mindegyik jelzi a bizonyosságot, a forrásadatot és az indoklást. A tervet csak elfogadás után módosítja, új tervverzióként, és ez azonnal visszavonható.
- **Tudástár:** 11 rövid magyar cikk ellenőrzött szakirodalmi forrásokkal. Offline is kereshető, és a releváns helyekről információs ikonok vezetnek hozzá.

## 2. Kész ticketek
ILP-09-01 … ILP-09-05 – mind **Completed** (összesen 64 Completed).

## 3. Hátralévő ticketek
9 Planned, 2 Deferred (Phase 10–12).

## 4. Megvalósított funkcionalitás
- **Szabályok és sorrend:** biztonság > regeneráció > adatminőség > progresszió > volumen > ütemezés > ciklus. Ha két javaslat ütközik, a magasabb prioritású nyer, a háttérbe szorultat pedig a „Részletek” alatt megnevezi.
- **Biztonság:**
  - kizárt vagy felszereléssel nem végezhető gyakorlat a tervben, csereajánlattal;
  - nem összerakható tervezett súly;
  - szabad szöveges kényelmetlenség, diagnózis nélkül;
  - ha még nincs megadva felszerelés, egyetlen beállítási javaslat jelenik meg (gyakorlatonkénti figyelmeztetésáradat helyett).
- **Regeneráció és adatminőség:** egyetlen általános fáradásjelzés; jelzés, ha sok sorozatnál hiányzik a RIR.
- **Progresszió:**
  - súlyemelés vagy -csökkentés a tervben (dupla progresszió);
  - stagnálásnál opcionális csere.
- **Volumen és ütemezés:**
  - eltérés a saját heti célodtól;
  - időkeret-túllépés (csak ha már megtörtént);
  - gyakran kihagyott gyakorlat;
  - a tervtől eltérő mért pihenő;
  - rendszeresen más sorrend (csak 3 azonos edzés után).
- **Életciklus:**
  - előnézet, majd elfogadás, halasztás (1/3/7 nap) vagy elutasítás (opcionális okkal);
  - azonnali visszavonás, amíg a terv nem változott;
  - az elfogadottak listája az elfogadás előtti és utáni teljesítmény összevetésével;
  - az elutasított javaslat csak új, releváns adat után jelenik meg újra;
  - a fejlesztői napló minden szabálykimenetet és döntést mutat.
- **Kontextus:**
  - edzés előtt: a nap gyakorlataira vonatkozó javaslatok az indítóképernyőn;
  - edzés közben: javaslat a következő sorozatra az előző eltérése alapján; időkeret-jelzés csak túllépés után;
  - edzés után: javaslat az összefoglalóban;
  - hét és ciklus végén: összegző javaslatok.
- **Szimulátor:** heti közvetlen sorozatok, edzésgyakoriság, becsült időtartam és átlagos cél-RIR. Csak tervmutatókat számol, nem jelez előre testi változást.
- **Kezdőlap:** az Iron Coach, a mezociklus, a testsúly és a heti edzésszám kártyája mostantól valós adatot mutat.
- **Kikapcsolás:** kikapcsolt Iron Coach mellett nem készül új javaslat (edzés közben sem), az előzmények megmaradnak.

## 5. Változott fájlok (főbb)
`src/engine/coach.ts`, `src/domain/coach/lifecycle.ts`, `src/domain/knowledge/articles.ts`, `src/app/data/useCoach.ts`, `src/features/coach/*`, `src/features/knowledge/*`, HomePage, StartScreen, ActiveWorkout, WorkoutPage, `build.ts` (kikapcsolás figyelembevétele), info ikonok (Módszertan, Ciklusok, Gyakorlatok, Izomcsoportok), routes, navigáció, tesztek, DECISION_LOG (E-45…E-49), tracking.

## 6. Előkészített migrációk
Nincs új (összesen 7).

## 7. Tényleges tesztek (2026. 12. 21., tiszta `npm ci` után)
- **Típusellenőrzés és lint:** hibátlan.
- **Unit tesztek:** 243 sikeres, háromszor egymás után.
- **Adatbázistesztek:** 16/16 sikeres. Az első futáskor kihagyódtak, mert a helyi PostgreSQL leállt; újraindítás után mind lefutott.
- **Build:** tiszta, titok nincs benne.
- **Vizuális ellenőrzés:** 701 ellenőrzés, 0 hiba (új oldalak: Iron Coach, Tudástár, egy cikk).
- **Új tesztek:**
  - 9 motor- és életciklus-teszt;
  - 1 felületi teszt: gyakorlat kizárása, biztonsági javaslat, előnézet, elfogadás új tervverzióval, visszavonás, elutasítás okkal, fejlesztői napló, tudástár keresés.
- **Források:** a tudástár szakirodalmi hivatkozásait 2026. 12. 21-én webes kereséssel ellenőriztem.

## 8. Korlátok és kockázatok
- A felismerések küszöbei mérnöki feltételezések (E-47).
- A tudástár szövegét érdemes átolvasnod.
- A felismerések a tervnapokat név szerint párosítják.
- Valódi iPhone-on nem teszteltem.

## 9. Teendők tőled
Nincs. Ha van időd, olvasd át a tudástár cikkeit.

## 10. Archívum
`Iron_Log_Pro_Phase_09.zip`

## 11. Következő fázis
Phase 10 – Kezdőlap, gyors naplózás, beállítások, értesítések, csiszolás.
