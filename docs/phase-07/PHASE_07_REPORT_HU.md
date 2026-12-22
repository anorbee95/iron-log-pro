# Phase 07 – fázisjelentés

Dátum: 2026. 12. 21. · Archívum: `Iron_Log_Pro_Phase_07.zip`

## 1. Vezetői összefoglaló
Elkészült a Fejlődés rész.
- **Áttekintés:** fix statisztikai kártyák heti, havi, éves és ciklus nézetben, egy második időszakkal is összevethetően.
- **Naptár:** interaktív havi nézet.
- **Gyakorlatgrafikonok:** valódi dátumokon, a becsült 1RM-et becslésként jelölve.
- **Rekordok:** rekordmotor és rekordgyűjtemény.
- **Izomcsoportok:** egyszerű lista, a közvetlen és a becsült közvetett volumen külön mezőben.
- **Jelentések:** heti, ciklus- és éves szöveges jelentés.
- **Export:** CSV, XLSX és JSON.

Kitalált adat sehol nincs: a hiányzó érték „–” vagy kihagyott pont, nem nulla, és összpontszám sincs.

## 2. Kész ticketek
ILP-07-01 … ILP-07-06 – mind **Completed** (összesen 50 Completed).

## 3. Hátralévő ticketek
23 Planned, 2 Deferred.

## 4. Megvalósított funkcionalitás
- **Áttekintés:**
  - fix kártyák: tervezett és spontán edzés külön, a részlegesek jelölve; edzésidő, munkasorozat, ismétlés, volumen, átlagos RIR (csak a rögzítettből), átlagos pihenő (csak a mértből, az ismeretlenek száma külön), tervteljesítés, időkeret-túllépés, aktív hetek;
  - tervteljesítés = teljesített / (teljesített + kihagyott) nap; ha nincs lezárt tervezett nap, „–” jelenik meg, nem 0 %;
  - második időszak szabadon választható az összevetéshez.
- **Naptár:**
  - teljesített, részleges, spontán, kihagyott és jövőbeli tervezett nap; múltbeli napot utólag nem jelöl tervezettnek;
  - egy napra koppintva: az edzések, a munka- és a mért pihenőidő, az időkeret.
- **Gyakorlatok:**
  - mutatók: legnagyobb és átlagsúly, sorozat, ismétlés, volumen, RIR, pihenő, becsült 1RM (szaggatott vonal, „becslés”), relatív erő az adott napi testsúllyal;
  - simított trend csak legalább 3 mérési pontnál;
  - legfeljebb 4 gyakorlat összevetése abszolút értékben vagy %-ban; a variánsok külön szerepelnek;
  - táblázatnézet, jelmagyarázat, rámutatásra adatpanel.
- **Rekordok:**
  - súly, ismétlés, ismétlés adott súllyal, becsült 1RM és volumen;
  - hatókör: mindenkori, éves és ciklus, mindegyik saját kiinduló értékkel;
  - a bemelegítő, a kimaradt és a bukott sorozat nem számít;
  - a rekordokat a rendszer mindig az aktuális adatokból számolja, így egy javítás után újraszámolódnak.
- **Izomcsoportok:**
  - 16 csoport, köztük a váll három része; nincs anatómiai hőtérkép;
  - közvetlen sorozat csak a gyakorlat fő célizmának számít; a közvetett becslés külön mezőben van, és nem adódik hozzá;
  - minden csoportnál: terv, cél és állapot, edzésgyakoriság; ellentétes izompárok aránya.
- **Jelentések:**
  - heti rövid és részletes jelentés; ciklusjelentés (hetek, trend, stagnálás, fáradásjelzés, összevetés az előző ciklussal, eltérő módszertan esetén figyelmeztetéssel); éves összesítő;
  - másolható, és .txt fájlként letölthető.
- **Export:**
  - sorozatonként egy sor; a CSV és az XLSX pontosan ugyanazokat a sorokat tartalmazza; JSON is elérhető;
  - a dátum ÉÉÉÉ-HH-NN formájú, a mértékegység az oszlopnevekben szerepel, az ismeretlen érték üres cella.

## 5. Változott fájlok (főbb)
`src/domain/stats/{dataset,metrics,series,records,muscles,reports,export}.ts`, `src/app/data/useStats.ts`, `src/ui/charts/LineChart.tsx`, `src/features/progress/*`, routes, `src/ui/styles/index.css` (validált grafikonszínek), `scripts/visual-check.mjs`, tesztek, DECISION_LOG (E-34…E-38), tracking.

## 6. Előkészített migrációk
Nincs új (összesen 6, változatlan).

## 7. Tényleges tesztek (2026. 12. 21., tiszta `npm ci` után)
- typecheck OK · lint OK
- Vitest: **219 sikeres** (háromszor egymás után); 15 kihagyva, ezek a `test:db` alatt futnak
- `test:db`: 15/15 sikeres
- build OK, a bundle-ben nincs titok
- `visual-check`: **513 ellenőrzés, 0 hiba**
  - új: a Fejlődés aloldalai, valódi rögzített adatokkal is;
  - a teszt az edzést részlegesként zárja le, és utána nézi meg a statisztikát
- Új tesztek: 13 doménteszt és 1 felületi teszt
- A generált XLSX fájlt az openpyxl hibátlanul megnyitotta, és az `unzip -t` ellenőrzésen is átment
- A grafikonszíneket a dataviz-validátorral ellenőriztem:
  - sötét felületen minden ellenőrzés sikeres;
  - világos felületen kontrasztfigyelmeztetést adott, ezért a grafikonon mindig van jelmagyarázat és táblázatnézet
- Javított hibák:
  - ugyanazon a napon tartott két edzés függőleges vonalat rajzolt; most dátumonként egy pont van;
  - mobilon túl kicsi volt a tengelyfelirat; most a grafikon a valós szélességhez igazodik.

## 8. Korlátok és kockázatok
- A tervteljesítés csak a lezárt napokat számolja (E-34).
- A közvetett izomvolumen 0,5-ös szorzója mérnöki feltételezés (E-35).
- A relatív erőhöz testsúlyadat kell; ennek felülete a 8. fázisban érkezik.
- Valódi iPhone-on nem teszteltem.

## 9. Teendők tőled
Nincs.

## 10. Archívum
`Iron_Log_Pro_Phase_07.zip`

## 11. Következő fázis
Phase 08 – Test, regeneráció és életmód.
