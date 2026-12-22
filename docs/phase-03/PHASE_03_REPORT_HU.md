# Phase 03 – fázisjelentés

Dátum: 2026. 12. 21. · Archívum: `Iron_Log_Pro_Phase_03.zip`

## 1. Vezetői összefoglaló
Elkészült:
- a **132 gyakorlatos magyar katalógus**: saját leírások, saját mozgásminta-piktogramok, saját gyakorlatok és preferenciák;
- az **offline kereső és szűrő**;
- az **egyetlen felszerelésprofil**;
- a **valóban összerakható súlyokat számoló kalkulátor**;
- a **rangsorolt, kompatibilis helyettesítő gyakorlatok**.

A választott Pulzus súlyzó lett az alkalmazás logója és ikonja. A B-01 lezárult: a régi projekt marad, csak a tartalmát törlöd.

## 2. Kész ticketek
ILP-03-01 … ILP-03-07 – mind **Completed**.

## 3. Hátralévő ticketek
54 Planned, 2 Deferred (összesen 21 Completed).

## 4. Megvalósított funkcionalitás
- **Katalógus:** fő és másodlagos izom (a vállnak három része), mozgásminta, eszköz, nehézség, terhelési mód, egyoldalasság. A variánsoknak külön azonosítójuk és külön statisztikájuk van.
- **Adatlap:** piktogram, leírás, gyakori hibák, csak https-es videólink.
- **Saját beállítások gyakorlatonként:** kedvenc, kizárt, négy 1–5-ös értékelés, jegyzet.
- **Saját gyakorlat:** teljes mezőkészlettel, akár egy beépített gyakorlat másolataként.
- **Keresés:** ékezet nélkül is működik; szűrhető izomra, mozgásra, eszközre, nehézségre, „csak a saját eszközeimmel”, kedvencekre. Globális kereső a mobil fejlécből és a desktop oldalsávból.
- **Felszerelés:** rudak, tárcsák (rúdra vagy kézisúlyzóra illők), fix és tárcsázható kézisúlyzó, kettlebell, pad, állvány, húzódzkodó, tolódzkodó, felső/alsó csiga, gépek, gumiszalag.
- **Súlykalkulátor:**
  - csak szimmetrikus, a meglévő tárcsákból valóban összerakható súlyt ad; oldalanként a legkevesebb tárcsát mutatja;
  - kezeli a kézisúlyzó-párt és az egykezes súlyzót, a csigát, a gépet és a testsúly melletti többletsúlyt;
  - ha a valós ugrás nagyobb a kértnél, ezt kg-ban és %-ban jelzi.
- **Helyettesítők:** csak kompatibilis és nem kizárt gyakorlat jelenik meg, magyar indoklással.

## 5. Változott fájlok (főbb)
`src/domain/exercise/*` (taxonómia, seed, katalógus, validálás, preferenciák), `src/domain/equipment/*`, `src/engine/weights.ts`, `src/features/exercises/*`, `src/features/equipment/*`, `src/features/search/*`, `src/ui/brand/Pictogram.tsx`, ikonok (`public/`), tesztek, DECISION_LOG, SETUP_GUIDE_HU, tracking.

## 6. Előkészített migrációk
Nincs új migráció. A 2. fázis öt migrációja változatlan.

## 7. Tényleges tesztek (2026. 12. 21.)
- typecheck OK · lint OK
- Vitest: **142/142 sikeres** (az adatbázistesztek külön futnak)
- `test:db`: 15/15 sikeres
- build OK, a bundle-ben nincs titok
- `visual-check`: **275 ellenőrzés, 0 hiba** (13 útvonal × 2 nézet × 2 téma, PWA offline)
- A tesztek két valódi hibát találtak, mindkettőt javítottam:
  - a 10 kg-os olimpiai tárcsákat a kalkulátor kézisúlyzó-rúdra is felrakta;
  - gyors, egymás utáni kattintásnál duplikált preferenciarekord keletkezett.

## 8. Korlátok és kockázatok
- A gyakorlatleírásokat edző nem lektorálta. Kérlek, nézd át őket.
- A piktogramok mozgásmintánként egységesek, nem gyakorlatonként.
- A „nagy ugrás” küszöbe mérnöki feltételezés, a 05-ös fázisban validálandó.

## 9. Teendők tőled
Nincs blokkoló teendő. Opcionálisan átnézheted a gyakorlatszövegeket.

## 10. Archívum
`Iron_Log_Pro_Phase_03.zip`

## 11. Következő fázis
Phase 04 – Edzéstervszerkesztő.
