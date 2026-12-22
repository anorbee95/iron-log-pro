# Phase 08 – fázisjelentés

Dátum: 2026. 12. 21. · Archívum: `Iron_Log_Pro_Phase_08.zip`

## 1. Vezetői összefoglaló
Elkészült a test- és életmódrész. Ide tartozik a testsúlynapló céllal és mérföldkövekkel, a testméretek, és a privát fotók feltöltéssel és összehasonlítással. Edzésnapi állapotfelmérés is van, könnyített nap javaslattal. Emellett rögzíthetők a kihagyási időszakok, a táplálkozás saját ételekkel és étkezésekkel, a mozgás és a folyadék. Végül van egy heti életmód-összegzés.

Minden adatot kézzel viszel be. Az alkalmazás étrendet nem ír elő, BMI-t nem számol, és ok-okozati következtetést nem von le. A hiányzó adat „nincs adat” jelölést kap, és nem számít rossznak.

## 2. Kész ticketek
ILP-08-01 … ILP-08-09 – mind **Completed** (összesen 59 Completed).

## 3. Hátralévő ticketek
14 Planned, 2 Deferred.

## 4. Megvalósított funkcionalitás
- **Testsúly:**
  - napi egy mérés, utólag is pótolható vagy javítható; jövőbeli dátum nem adható meg;
  - 7 napos átlag csak valós mérésekből, legalább 3 mérés esetén; a hiányzó napokat nem tölti ki becsült értékkel;
  - céltestsúly, céldátum és mérföldkövek;
  - heti emlékeztető az alkalmazáson belül.
- **Testméretek:**
  - öt kötelező körméret, rövid mérési útmutatóval;
  - a részleges mérés piszkozatként az eszközön marad;
  - a testzsír és az izomtömeg mindig a mérőeszköz becsléseként jelenik meg;
  - grafikon és két dátum összehasonlítása.
- **Fotók:**
  - a böngésző kicsinyíti a képet (leghosszabb oldal legfeljebb 1600 px) és újrakódolja, így a metaadatok (pl. hely) nem kerülnek mentésre;
  - a kép először az eszközre mentődik, onnan kerül a privát tárolóba; nyilvános URL nincs, a megjelenítés rövid ideig érvényes, aláírt linkkel történik;
  - fotónként törölhető; a törlés a méréseket nem érinti;
  - két dátum azonos nézete összevethető egymás mellett vagy csúszkával; ha az egyik nézet hiányzik, ezt szövegesen jelzi.
- **Regeneráció:**
  - opcionális állapotfelmérés csak az edzés indításakor;
  - ha legalább két gyenge jel van, könnyített napot javasol, ezt egy koppintással fogadhatod el;
  - szabad szöveges kényelmetlenség-mező, diagnózis nélkül.
- **Kihagyások:**
  - kategória (betegség, szabadság, egyéb), időtartam, megjegyzés; kategória szerint szűrhető;
  - a legutóbbi kihagyás megjelenik az edzésindító képernyőn.
- **Táplálkozás:**
  - saját ételek; a mennyiség szerint arányosan számol (pl. 150 g = 1,5 adag);
  - mentett étkezések szorzóval; kézi bevitel;
  - napi összesítő; a saját célhoz képesti eltérés semleges szöveggel jelenik meg, nem büntető hangnemben.
- **Mozgás és folyadék:** lépés, séta, kardió és egyéb tevékenység; napi folyadék gyors +250/+500 ml gombokkal.
- **Heti összegzés:** testsúly, testméret, mozgás, folyadék, táplálkozás, regeneráció és erő (becsült 1RM, illetve relatív erő) egy nézetben. Ok-okozati állítást nem tesz.

## 5. Változott fájlok (főbb)
- `src/domain/body/body.ts`, `src/domain/lifestyle/{lifestyle,weekly}.ts`, `src/data/photo-sync.ts`, `src/lib/image.ts`
- `src/features/body/*`, `src/features/lifestyle/*`
- `src/data/local/db.ts` (helyi adatbázis v2: fotók), `store.ts`
- `src/data/remote/supabase.ts` (privát tároló), `memory-remote.ts`
- DataProvider, StartScreen, routes, navigáció
- Új migráció; tesztek; DECISION_LOG (E-39…E-44)

## 6. Előkészített migrációk
**Új: 7. `20261221140000_pro_body_goals_and_breaks.sql`**
- Csak új mezőket ad hozzá, és többször is lefuttatható: testsúly-mérföldkövek a profilban, valamint a kihagyás kategóriája.
- A futtatási sorrend a `docs/setup/SETUP_GUIDE_HU.md` útmutatóban van (összesen 7 migráció).

## 7. Tényleges tesztek (2026. 12. 21., tiszta `npm ci` után)
- **Típusellenőrzés és lint:** hibátlan.
- **Unit tesztek:** 233 sikeres, háromszor egymás után.
- **Adatbázistesztek:** 16/16 sikeres. Új teszt: a 7. migráció ellenőrzése (érvénytelen kategória elutasítva, mérföldkövek JSON-ja visszaolvasható).
- **Build:** tiszta, titok nincs benne.
- **Vizuális ellenőrzés:** 635 ellenőrzésből 0 hiba.
  - Új: valódi fotófeltöltés headless Chrome-ban, egy általam generált tesztképpel. A 2400×3200-as JPEG 1200×1600-as WebP lett, két dátummal, összehasonlítással.
- **Új tesztek:**
  - 11 doménteszt, köztük a fotók szinkronja egy szimulált tárolóval: offline megtartja a fájlt, feltöltés, törlés;
  - 2 felületi teszt: testsúly javítása, piszkozat újraindítás után, étel arányos számítása, kihagyás szűrése;
  - a helyi adatbázis v1 → v2 frissítésének tesztje.

## 8. Korlátok és kockázatok
- **Fotók a mentésben:** a fotófájlok nem részei a JSON-mentésnek.
- **Supabase-tároló:** az éles tárolóval nem teszteltem; a feltöltést, az aláírt linket és az idegen hozzáférés tiltását az ILP-11-02-ben te ellenőrzöd.
- **Regenerációs küszöbök:** mérnöki feltételezések (E-39).
- **Dátumformátum:** a dátummezők formátuma a böngésző nyelvétől függ; a tesztböngésző angol volt, magyar iPhone-on magyar formátum jelenik meg. Ezt nem ellenőriztem.
- **iPhone:** valódi iPhone-on nem teszteltem.

## 9. Teendők tőled
Supabase összekötésekor a 7. migrációt is futtasd le (az útmutató szerint). Más teendő nincs.

## 10. Archívum
`Iron_Log_Pro_Phase_08.zip`

## 11. Következő fázis
Phase 09 – Iron Coach és tudástár.
