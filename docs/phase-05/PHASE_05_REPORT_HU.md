# Phase 05 – fázisjelentés

Dátum: 2026. 12. 21. · Archívum: `Iron_Log_Pro_Phase_05.zip`

## 1. Vezetői összefoglaló
Elkészült a szabályalapú edzésmotor és a ciklustervezés:
- **mezociklus:** indítás, szüneteltetés, lezárás, deload;
- **makrociklus:** hosszú távú célok mérföldkövekkel;
- **módszertan:** négy profil és egy saját;
- **progresszió:** RIR-alapú dupla progresszió, csak valóban összerakható súlyokkal;
- **elemzések:** trend, stagnálás, fáradtság, visszatérés kihagyás után;
- **tervgenerálás és ciklusértékelés:** determinisztikus, helyi tervgenerátor és ciklusértékelés.

Az edzésmotor semmit nem alkalmaz magától: minden javaslat indokolt, megmutatja a bizonyosság szintjét és a forrásedzéseket, és jóváhagyást kér.

## 2. Kész ticketek
ILP-05-01 … ILP-05-08 – mind **Completed** (összesen 36 Completed).

## 3. Hátralévő ticketek
37 Planned, 2 Deferred.

## 4. Megvalósított funkcionalitás
- **Mezociklus:**
  - indítás az aktív tervhez a profil hosszával (alapból 6 hét); heti RIR-célok, az utolsó héten állítható deload;
  - a hét csak akkor lép, ha minden napja teljesítve vagy kihagyva; szüneteltetés alatt nem lép;
  - egyszerre egy ciklus futhat.
- **Makrociklus:** cél, időszak, mérföldkövek; a ciklusok időrendben látszanak.
- **Módszertan:** Izomépítés, Erőnövelés, Fogyás melletti izommegőrzés és Általános fittség profil, plusz egy saját, szerkeszthető profil, ellenőrzött tartományokkal. Mentéskor a saját profil új szabályverziót kap, a régi ajánlások a sajátjukat őrzik. Van globális Iron Coach kapcsoló is.
- **Edzésmotor:**
  - dupla progresszió;
  - 0 RIR érvényes érték; a bukás külön jelzés; a hiányzó RIR alacsony bizonyosságot jelent, és a célértékkel nem pótlódik;
  - e1RM számítás;
  - trend három szinten: nincs jelzés, előzetes jelzés, valódi trend;
  - általános fáradtságjelzés; óvatos visszatérési javaslat kihagyás után.
- **Generátor:**
  - napok, cél, időkeret, prioritások, felszerelés, kizárások, kerülendő mozgások és tapasztalat alapján tervez;
  - minden kompromisszumot megindokol;
  - csak piszkozatként ment, aktiválni te aktiválod.
- **Ciklusértékelés:** gyakorlatonként forrásedzések, javasolt kezdősúly, megtartás vagy csere, és jelzi, ha nincs elég adat.

## 5. Változott fájlok (főbb)
`src/engine/{types,method,strength,progression,cycle,generator,evaluation}.ts`, `src/domain/program/{cycle-repo,method-repo}.ts`, `src/domain/workout/logged.ts`, `src/features/{cycles,method,generator}/*`, `src/app/data/useCycles.ts`, tesztek, DECISION_LOG, tracking.

## 6. Előkészített migrációk
Nincs új (összesen 6, változatlan).

## 7. Tényleges tesztek (2026. 12. 21.)
- typecheck OK · lint OK
- Vitest: **186/186 sikeres**; a felületi teszteket hatszor egymás után futtattam, mind sikeres
- `test:db`: 15/15 sikeres
- build OK, a bundle-ben nincs titok
- `visual-check`: **371 ellenőrzés, 0 hiba**
- Az edzésmotor 30 tesztje lefedi a specifikáció összes példáját: 70→72 kg; 10/9/10-nél nincs emelés; hiányzó RIR; 0 RIR; bukás; e1RM 88,67 és 93,33; 35 kg elérhető, 36 nem; 3 teljesített + 1 kihagyott → 100% / 75%.
- Javított hiba: a tervfolyamat tesztje terhelés alatt időnként elbukott, mert még az oldal újrarajzolása előtt ellenőrzött. Az ok a tesztben volt, nem az alkalmazásban.

## 8. Korlátok és kockázatok
A küszöbök mérnöki feltételezések, valós naplókkal validálandók: visszatérési csökkentés, stagnáláshoz szükséges edzésszám, deload-szorzók, generátorfelosztás (E-25). A ciklusértékelés valós adatot a 6. fázistól kap.

## 9. Teendők tőled
Nincs.

## 10. Archívum
`Iron_Log_Pro_Phase_05.zip`

## 11. Következő fázis
Phase 06 – Edzésélmény (offline edzésnapló és időzítés).
