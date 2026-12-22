# Ticketgyűjtemény

P0 alapvető kiadási/biztonsági blokk; P1 fő hatókör; P2 kiegészítő; P3 halasztott. Függőségek szándékosan sorosak. Státusz kezdetben Tervezett/Halasztott.

## ILP-00-01 – Audit és baseline
**Prioritás:** P0 | **Függőség:** — | **Döntések:** 9.1,4,21–23,36–39

**Feladat:** Leltározd a v6 forrását, Supabase táblákat, policy-kat, auth és hosting konfigurációt; dokumentáld az eltéréseket, ne módosíts.

**Elfogadás:** Repo és projekt azonosítva; meglévő adat és táblák érintetlenek; üres Pro névtér terve jóváhagyható.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-00-02 – Tiszta indulás és cutover terv
**Prioritás:** P0 | **Függőség:** ILP-00-01 | **Döntések:** 9.21–25

**Feladat:** Tervezd meg a régi fiók megtartását új üres Pro táblákkal; ne importálj v6 adatot; rollback útvonal.

**Elfogadás:** Nincs DROP/TRUNCATE; kézi export útmutató elkészült; új app nem olvassa a régi naplókat.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-00-03 – Költség és függőségek ellenőrzése
**Prioritás:** P0 | **Függőség:** ILP-00-02 | **Döntések:** 9.34–39

**Feladat:** Vizsgáld meg az ingyenes Supabase/Vercel/GitHub feltételeket, OTP limitet és képtárhelyet; dokumentáld a blokkoló korlátokat.

**Elfogadás:** Aktuális dokumentáció alapján ellenőrzött; nincs fizetős szolgáltatás jóváhagyás nélkül.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-01-01 – React/TS/Vite projektváz
**Prioritás:** P0 | **Függőség:** ILP-00-03 | **Döntések:** 9.2,3,5,43–46

**Feladat:** Privát repo, strict TypeScript, Tailwind, shadcn/ui, domainmodulok, Vitest, lint, build és CI.

**Elfogadás:** Tiszta checkoutból telepítés és build működik; unit/integrációs tesztek futnak; titokellenőrzés aktív.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-01-02 – Arculati alapok és logókoncepció
**Prioritás:** P0 | **Függőség:** ILP-01-01 | **Döntések:** 8.1–6,21–24

**Feladat:** Iron Log Pro, grafit/lime, három eltérő logó/ikon koncepció jóváhagyásra; sötét/világos/rendszer téma, előre definiált akcentusok.

**Elfogadás:** Mindhárom téma olvasható; akcentus mentődik; végleges ikon csak választás után; reduced-motion támogatás.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-01-03 – Mobil és desktop alkalmazáskeret
**Prioritás:** P0 | **Függőség:** ILP-01-02 | **Döntések:** 8.7,19–22,31–32

**Feladat:** Öt alsó mobil menü; desktop többoszlopos keret, azonos funkciók; magyar UI, metrikus egység.

**Elfogadás:** Mobilon nincs vízszintes görgetés; desktopon navigálható; minden útvonal elérhető.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-01-04 – Telepíthető PWA
**Prioritás:** P0 | **Függőség:** ILP-01-03 | **Döntések:** 9.6,14

**Feladat:** Manifest, ikonkészlet, service worker, offline app shell, biztonságos frissítési értesítés.

**Elfogadás:** HTTPS alatt telepíthető; offline shell nyílik; aktív edzés nem szakad meg frissítés miatt.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-02-01 – Pro adatmodell és migrációk
**Prioritás:** P0 | **Függőség:** ILP-01-04 | **Döntések:** 9.4,11,21

**Feladat:** Új pro_ táblák és indexek, tulajdonos FK-k, check constraint-ek, RLS; régi adatok változatlanul.

**Elfogadás:** Migráció ismételhető helyi fixture-ön; idegen owner nem olvashat/írhat; semmi éles destruktív művelet.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-02-02 – OTP-only belépés
**Prioritás:** P0 | **Függőség:** ILP-02-01 | **Döntések:** 9.7–12

**Feladat:** Meglévő fiókra e-mail kód, nem magic link; új regisztráció tiltva; kódot appban ellenőrizd, session refresh, logout.

**Elfogadás:** Helyes kód beléptet; rossz/lejárt kód és 429 kezelve; más fiók nem fér hozzá; jelszófolyamat nincs.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-02-03 – Eszközalapú alkalmazászár
**Prioritás:** P0 | **Függőség:** ILP-02-02 | **Döntések:** 9.13

**Feladat:** Vizsgáld a támogatott platformazonosítást; csak valós hitelesítéssel védj, biztonságos fallback.

**Elfogadás:** Nem támogatott esetben világos jelzés; nincs álbiometria; zárolva fotó és napló nem látszik.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-02-04 – IndexedDB adatmodell
**Prioritás:** P0 | **Függőség:** ILP-02-03 | **Döntések:** 9.14–15

**Feladat:** Verziózott object store-ok, tulajdonosonként elkülönített cache, atomikus helyi írás, offline outbox.

**Elfogadás:** Reload és offline újraindítás megőrzi a mentett adatot; migráció nem veszít rekordot.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-02-05 – Idempotens szinkron
**Prioritás:** P0 | **Függőség:** ILP-02-04 | **Döntések:** 9.16–20

**Feladat:** Per-record last-write-wins, stabil UUID és mutation id, tombstone; újrapróbálkozás és pull cursor.

**Elfogadás:** Ismételt mutation nem duplikál; régebbi verzió nem írja felül az újabbat; törlés nem támad fel.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-02-06 – Szinkron státusz és manuális mentés
**Prioritás:** P1 | **Függőség:** ILP-02-05 | **Döntések:** 8.28,9.20

**Feladat:** Diszkrét ikon, függő műveletek, offline/hiba jelzés, utolsó sikeres szinkron és manuális újrapróba.

**Elfogadás:** Offline írás után pending látszik; sikeres feltöltés frissíti időpontot; hiba nem rejti el a mentetlen állapotot.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-02-07 – Verziózott backup és restore
**Prioritás:** P1 | **Függőség:** ILP-02-06 | **Döntések:** 9.24–27,5.33

**Feladat:** JSON-export/import, séma és tulajdonos ellenőrzés; előnézet, előzetes backup, atomikus restore; fotófájlok külön manifesttel.

**Elfogadás:** Hibás verzió elutasítva; round-trip visszaállít; rossz fájl nem írja felül az adatot; nincs v6 importer.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-03-01 – Gyakorlatkatalógus és seed
**Prioritás:** P1 | **Függőség:** ILP-02-07 | **Döntések:** 2.1,3–5,7

**Feladat:** 100–150 gyakori gyakorlat magyar adatokkal, fő/másodlagos izom, mozgásminta, felszerelés, nehézség, terhelési jelleg, variánscsoport.

**Elfogadás:** 100–150 egyedi ID, hiánytalan kötelező mezők; variánsok külön statisztikát kapnak.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-03-02 – Gyakorlatadatlap és média
**Prioritás:** P1 | **Függőség:** ILP-03-01 | **Döntések:** 2.4,8.24

**Feladat:** Kép, leírás, gyakori hibák, opcionális videólink; jogtisztán vagy eredeti; képek csak adatlapokon.

**Elfogadás:** Linkek ellenőrizhetők; hiányzó kép fallback; nincs kép az edzésnapló sorain.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-03-03 – Saját gyakorlat és preferencia
**Prioritás:** P1 | **Függőség:** ILP-03-02 | **Döntések:** 2.2,6,13

**Feladat:** Saját rekord teljes mezőkészlettel, kedvenc, kizárt, szubjektív értékelés/célizom/kényelmetlenség.

**Elfogadás:** Kizárt nem generálható; szerkesztés nem írja át a történeti snapshotot.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-03-04 – Keresés és szűrés
**Prioritás:** P1 | **Függőség:** ILP-03-03 | **Döntések:** 2.5,8.11–12

**Feladat:** Név, izom, felszerelés, minta, nehézség, saját eszköz, kedvencek; gyakorlat és terv globális keresője.

**Elfogadás:** Kombinált szűrés offline; üres állapot; kiválasztás tervezőből és menüből.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-03-05 – Felszerelésleltár
**Prioritás:** P1 | **Függőség:** ILP-03-04 | **Döntések:** 1.5,2.8–9

**Feladat:** Egy szerkeszthető profil, rúd/EZ saját súly, tárcsa darabszám, kézisúlyzók, pad, húzódzkodó, tolódzkodó, felső csiga, állvány hiánya.

**Elfogadás:** A felső csigás korlátozás menthető; nem ajánl rack-et igénylő gyakorlatot.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-03-06 – Súlykalkulátor
**Prioritás:** P1 | **Függőség:** ILP-03-05 | **Döntések:** 2.9–10,3.14–15

**Feladat:** Számíts legális szimmetrikus tárcsakombinációt és elérhető súlyokat, gépi/egykezes/BW egység szerint.

**Elfogadás:** Tárcsaszám nem túlléphető; lehetetlen súly nem javasolható; nagy ugrás látható.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-03-07 – Helyettesítő gyakorlatok
**Prioritás:** P1 | **Függőség:** ILP-03-06 | **Döntések:** 2.11–12,3.29

**Feladat:** Rangsor izom, mozgásminta, eszköz és kizárás szerint; egyszeri vagy végleges csere.

**Elfogadás:** Rack nélküli guggolás alternatívái kompatibilisek; csere nem módosít történeti edzést.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-04-01 – Profil, célok, prioritások
**Prioritás:** P1 | **Függőség:** ILP-03-07 | **Döntések:** 1.3,9–12,14

**Feladat:** Magasság, életkor, tapasztalat, cél, idő, korlátozás, céltestsúly, izomprioritás; négy edzéscél.

**Elfogadás:** Korlátozás és prioritás eljut a generátorba; adat opcionális, ahol nem szükséges.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-04-02 – Terv CRUD és archiválás
**Prioritás:** P1 | **Függőség:** ILP-04-01 | **Döntések:** 1.4,6,8,2.14–15,21

**Feladat:** Szabad napok és gyakorlatok, egy aktív terv, mentett/archivált tervek; Upper/Lower az egyetlen beépített sablon; másolás.

**Elfogadás:** Duplikálás új ID-t ad; egyszerre csak egy aktív terv; manuális szabad felosztás lehetséges.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-04-03 – Nap és gyakorlat szerkesztő
**Prioritás:** P1 | **Függőség:** ILP-04-02 | **Döntések:** 2.14,16,19

**Feladat:** Sorozatszám, ismétléstartomány, súly, RIR, pihenő, sorozatonként célok; sorrend szerkeszthető.

**Elfogadás:** Sorozat-cél felülírás működik; valid min/max; 2:30 alap max felülírható.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-04-04 – Szuperszett és terhelési módok
**Prioritás:** P1 | **Függőség:** ILP-04-03 | **Döntések:** 2.17–20,4.23,29

**Feladat:** Munka/bemelegítés, két gyakorlat összekapcsolása; barbell összsúly, DB per kéz, BW hozzáadott/rásegítő; közös ismétlésszám.

**Elfogadás:** Nincs drop-set scope; oldalanként nem kötelező adat; szuperszett nem szakad ketté.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-04-05 – Tervverzió és immutable snapshot
**Prioritás:** P1 | **Függőség:** ILP-04-04 | **Döntések:** 2.22,7.18–19

**Feladat:** Aktiváláskor verzió, módosítás új verzió; lezárt session snapshot; rövid undo ajánlás alkalmazása után.

**Elfogadás:** Régi edzés értékei nem módosulnak; verziólista olvasható; undo csak közvetlenül.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-04-06 – Ütemezés és spontán edzés
**Prioritás:** P1 | **Függőség:** ILP-04-05 | **Döntések:** 1.7,13,3.3,24,4.5

**Feladat:** Fix naptári nap vagy sorrendi edzés; kihagyás és spontán üres/sablon/másolat; spontán nem lépteti tervet.

**Elfogadás:** Kihagyott edzés státuszt kap és tovább lehet lépni; spontán edzés külön jelölt.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-04-07 – Időbecslés és tervellenőrzés
**Prioritás:** P1 | **Függőség:** ILP-04-06 | **Döntések:** 1.12,2.25–29

**Feladat:** Edzésidő becslés, volumen, gyakoriság, izomegyensúly, felszerelés, regeneráció; kompromisszumos rövidítés jóváhagyással.

**Elfogadás:** Nem kompatibilis terv jelölve; időkorlát eltérés látható; jóváhagyás nélkül nincs írás.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-05-01 – Mezociklus életciklus
**Prioritás:** P1 | **Függőség:** ILP-04-07 | **Döntések:** 3.1–4,6,24,26–28

**Feladat:** Szabad hossz, 6 hét alap; fokozatos intenzitás, tervezett/adaptív deload; hét lezárása resolved napok után; manuális pause.

**Elfogadás:** Minden kész vagy kihagyott nap után lép; pause nem léptet; deload állítható és külön edzésnap könnyíthető.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-05-02 – Makrociklus és célmérföldkő
**Prioritás:** P1 | **Függőség:** ILP-05-01 | **Döntések:** 1.14,3.5,7.25

**Feladat:** Több mezociklus, rövid/hosszú cél, mérföldkövek; edző célértékelése ciklus végén.

**Elfogadás:** Több ciklus sorrendben és évben látszik; automatikus célértékelés csak lezáráskor.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-05-03 – RIR felülírás és napló típus
**Prioritás:** P1 | **Függőség:** ILP-05-02 | **Döntések:** 3.7–11,18

**Feladat:** Heti cél → gyakorlat → sorozat; tényleges RIR nullable 0–5, 5+, failed flag; cél és tény külön.

**Elfogadás:** 0 nem üres; failed nem RIR; hiányzó RIR nem lesz célérték automatikusan.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-05-04 – Dupla progresszió
**Prioritás:** P1 | **Függőség:** ILP-05-03 | **Döntések:** 3.12–20,31

**Feladat:** Összes munkasorozat felső határ + megfelelő RIR; 2 kg default, 1/2/4, egyedi lépcső; elérhető súly, hiányzó RIR alacsony bizonyosság.

**Elfogadás:** 70→72 példa megfelelő; hiányzó RIR nem magas bizonyosság; nagy ugrás jelzés és jóváhagyás.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-05-05 – Trend, stagnálás, terheléscsökkentés
**Prioritás:** P1 | **Függőség:** ILP-05-04 | **Döntések:** 3.16–17,21–25,29–30

**Feladat:** Összehasonlítható súly/ismétlés/RIR trend, általános fáradás, volumen és visszatérés; egyetlen rossz edzés nem automatikus tervcsere.

**Elfogadás:** Kevés adatnál nincs trend; visszatérési javaslat külön; terv változatlan elfogadásig.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-05-06 – Módszertani profilok
**Prioritás:** P1 | **Függőség:** ILP-05-05 | **Döntések:** 2.23,7.6–11

**Feladat:** Négy célprofil, egy saját szerkeszthető profil, 6 hetes RIR preset, haladó paraméterek és globális ajánláskapcsoló.

**Elfogadás:** Validált tartományok; szabálymódosítás nem ír régi ajánlást; kikapcsolás elrejti új ajánlást.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-05-07 – Helyi tervgenerátor
**Prioritás:** P1 | **Függőség:** ILP-05-06 | **Döntések:** 1.4,10,2.23–31

**Feladat:** Deterministic seed/rangsorolás; cél, napok, korábbi teljesítmény, eszköz, preferencia, regeneráció, idő, prioritás; előnézet és szerkesztés.

**Elfogadás:** Offline fut; kizárt/nem kompatibilis kizárva; megmagyarázott kompromisszum; aktiválás csak jóváhagyással.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-05-08 – Ciklusértékelés és új terv
**Prioritás:** P1 | **Függőség:** ILP-05-07 | **Döntések:** 3.6,31,5.25

**Feladat:** Összesítés és javasolt következő ciklus kezdősúly, megtartás/csere, volumen, deload.

**Elfogadás:** Nincs automatikus aktiválás; forrásedzések azonosíthatók; elégtelen adat jelölve.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-06-01 – Egygombos edzésindítás
**Prioritás:** P1 | **Függőség:** ILP-05-08 | **Döntések:** 4.1–5,19

**Feladat:** Opcionális tervelőnézet és állapotfelmérés; súlyajánlás/célok; előző munkasúly külön, nem teljes előző sorozat.

**Elfogadás:** Egy gombbal draft; célérték és tény külön; spontán útvonal is működik.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-06-02 – Bemelegítő sorozatok
**Prioritás:** P1 | **Függőség:** ILP-06-01 | **Döntések:** 4.6–10

**Feladat:** Nincs általános rutin; gyakorlat, súly és előzmény alapján opcionális bemelegítő javaslat, összecsukható napló, azonos pihenő.

**Elfogadás:** Bemelegítés nem munkavolumen; szerkeszthető; kompatibilis tárcsák; kihagyható.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-06-03 – Aktív edzés lista és fókusz
**Prioritás:** P1 | **Függőség:** ILP-06-02 | **Döntések:** 4.11–16,8.24

**Feladat:** Aktuális nyitott, többi csukva; automatikus következő, visszalépés, sorrend, csere/kihagyás, minimalista fókusz.

**Elfogadás:** Teljesítés következőt nyit; szuperszett összetart; nincs gyakorlati kép vagy zavaró popup.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-06-04 – Sorozat gyorsbevitel
**Prioritás:** P1 | **Függőség:** ILP-06-03 | **Döntések:** 4.17–24

**Feladat:** Plusz/minusz és 16px direkt input, RIR gyors választó, előző sorozat másolás, hozzáadás/törlés, közös ismétlés egyoldalasnál.

**Elfogadás:** Pipa atomikusan ment és rest indul; teljesített sorozat törlés védett; RIR üres maradhat; azonnal javítható.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-06-05 – Pihenőidő sticky
**Prioritás:** P1 | **Függőség:** ILP-06-04 | **Döntések:** 4.25–29,31

**Feladat:** Egysoros hátralévő idő, −15/+15, stop; default 150s max, egyedi felülírás; deadline; auto on/off; superset-pár után.

**Elfogadás:** Lejáratkor eltűnik; háttérből helyes; nincs hang/rezgés; 0 alatt nem fut.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-06-06 – Tényleges munka- és pihenőidő
**Prioritás:** P1 | **Függőség:** ILP-06-05 | **Döntések:** 4.28,30,5.6

**Feladat:** Következő sorozat indítás művelet rögzíti pihenő végét; session elapsed mínusz explicit pause; időmérés hiány esetén ismeretlen.

**Elfogadás:** Korai indítás leállítja timert; 90s valódi rest naplózható; ismeretlen nem nullának álcázott.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-06-07 – Aktív draft helyreállítás
**Prioritás:** P1 | **Függőség:** ILP-06-06 | **Döntések:** 4.32,9.19

**Feladat:** Minden input, sorrend, időbélyeg, timer és draft helyileg mentve; nincs élő eszközközi folytatás.

**Elfogadás:** Újraindítás ugyanoda tér vissza; lejárt timer rejtett; kész edzés egyszer kerül felhőbe.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-06-08 – Lezárás, összefoglaló és szerkesztés
**Prioritás:** P1 | **Függőség:** ILP-06-07 | **Döntések:** 4.33–37

**Feladat:** Hiányos edzés megerősítéssel; rekord, idő, volumen, összehasonlítás, javaslat; opcionális értékelés; csak aznapi edit.

**Elfogadás:** Múlt nap nem szerkeszthető; nincs backdate session; hiányzó sorozat nem teljesnek számol.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-07-01 – Alapmutatók és naptár
**Prioritás:** P1 | **Függőség:** ILP-06-08 | **Döntések:** 5.1–6

**Feladat:** Heti/havi/éves/ciklus szűrők, két időszak, tervteljesítés, interaktív naptár és munka/pihenő/időkeret.

**Elfogadás:** Spontán külön; kihagyás nem teljesítés; null denominator nem százalék; időszakhatár helyes.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-07-02 – Gyakorlatgrafikonok
**Prioritás:** P1 | **Függőség:** ILP-07-01 | **Döntések:** 5.7–13

**Feladat:** Súly max/átlag/sorozat, ismétlés, volumen, RIR, pihenő, e1RM jelöléssel, relatív erő, simított trend, több gyakorlat abszolút/% összevetés.

**Elfogadás:** Valódi dátumok; hiányzó pont nem nulla; összehasonlítható variánsok; e1RM becslés.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-07-03 – Rekordmotor és gyűjtemény
**Prioritás:** P1 | **Függőség:** ILP-07-02 | **Döntések:** 5.14–17,8.30

**Feladat:** Súly/ismétlés/adott súly/e1RM/volumen rekord, éves/ciklus/all-time; diszkrét edzésjelzés, összesítés.

**Elfogadás:** Bemelegítés és inkomplett kizárva; javítás újraszámol; első rekord nem hamis javulás.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-07-04 – Izomcsoportlista és volumen
**Prioritás:** P1 | **Függőség:** ILP-07-03 | **Döntések:** 2.25,5.18–24

**Feladat:** Egyszerű lista fő izomcsoportok + váll 3 része; közvetlen sorozat csak fő célizomra; becsült közvetett külön; cél, terv/tény és gyakoriság.

**Elfogadás:** Nincs anatómiai heatmap; 3 mell sorozat nem 3 tricepsz közvetlen; indirekt külön mező.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-07-05 – Heti/ciklus/éves jelentés
**Prioritás:** P1 | **Függőség:** ILP-07-04 | **Döntések:** 5.25–29,34

**Feladat:** Heti rövid és részletes, ciklus teljesítmény/volumen/RIR/stagnálás/fáradás/ajánlás, éves összesítő; terv összevetés.

**Elfogadás:** Nincs kompozit pontszám; export egyszerű szöveg; összehasonlítás eltérő cél feltüntetésével.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-07-06 – Fix statisztikai dashboard és export
**Prioritás:** P1 | **Függőség:** ILP-07-05 | **Döntések:** 5.30–34

**Feladat:** Fix kártyák, nincs pinned chart; CSV, XLSX és JSON export; valid dátum/egység; adathiány őszinte.

**Elfogadás:** CSV/XLSX azonos tényleges sorok; üres állapot; nincs mesterséges trend.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-08-01 – Testsúlynapló és célok
**Prioritás:** P1 | **Függőség:** ILP-07-06 | **Döntések:** 6.1–6

**Feladat:** Manuális dátum, mérési javítás/pótlás bármikor, opcionális 7 napos átlag, heti emlékeztető, cél és mérföldkő; nincs BMI.

**Elfogadás:** Hiányzó nap nem interpolált tény; dátum javítása újraszámol; nincs automatikus fogyási előírás.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-08-02 – Testméret és összetétel
**Prioritás:** P1 | **Függőség:** ILP-08-01 | **Döntések:** 6.7–12

**Feladat:** Derék/mellkas/csípő/kar/comb; fix lista kötelező teljes mérésnél; testzsír/izomtömeg manuális; rövid útmutató, grafikon és összehasonlítás.

**Elfogadás:** Testsúly külön rögzíthető; részleges mérés draft; valódi mért adat és becslés külön jelölve.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-08-03 – Privát fotógaléria
**Prioritás:** P1 | **Függőség:** ILP-08-02 | **Döntések:** 6.13–18,9.26

**Feladat:** Dátum, elöl/oldal/hát, optimalizálás, privát bucket, opcionális helyi cache, szöveges fotóútmutató, fotónként törlés.

**Elfogadás:** Nincs public URL; idegen hozzáférés tiltott; törlés a file-t és cache-t törli, méréseket nem.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-08-04 – Fotó-összehasonlító
**Prioritás:** P1 | **Függőség:** ILP-08-03 | **Döntések:** 6.15

**Feladat:** Két dátum azonos nézet egymás mellett vagy csúszkával.

**Elfogadás:** Azonos nézet párosítható; hiányzó fotónál érthető állapot; nincs testzsír-becslés képből.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-08-05 – Regeneráció edzésnapon
**Prioritás:** P1 | **Függőség:** ILP-08-04 | **Döntések:** 4.2,35,6.19–24

**Feladat:** Opcionális 1–5 alvásminőség, energia, fáradás, kedv, izomláz, stressz, közérzet, alvásóra; szöveges állapot; edzés után értékelés.

**Elfogadás:** Nem edzésnapon nincs kötelező check-in; hiány nem rossz; javaslat jóváhagyható.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-08-06 – Kihagyási időszak és megjegyzés
**Prioritás:** P1 | **Függőség:** ILP-08-05 | **Döntések:** 6.25–26,3.30

**Feladat:** Betegség/szabadság/egyéb dátumtartomány, kényelmetlenség szabad szöveg; kontextus visszatéréshez.

**Elfogadás:** Nincs diagnózis; kihagyott időszak szűrhető; nincs kötelező fájdalomskála.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-08-07 – Táplálkozás és saját ételek
**Prioritás:** P1 | **Függőség:** ILP-08-06 | **Döntések:** 6.27–29

**Feladat:** Manuális kcal/P/C/F, saját élelmiszer és étkezés mentés, adagok, opcionális saját célok.

**Elfogadás:** Adag szorzása helyes; nincs külső élelmiszer DB vagy automatikus megszorítás; eltérés nem büntető.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-08-08 – Aktivitás és folyadék
**Prioritás:** P1 | **Függőség:** ILP-08-07 | **Döntések:** 6.30–32

**Feladat:** Manuális lépés, séta, kardió, egyéb, időtartam; napi folyadék összmennyiség.

**Elfogadás:** Napi összesítő, nincs szokáskövető; import adapter későbbi.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-08-09 – Fizikai és heti életmód összefoglaló
**Prioritás:** P1 | **Függőség:** ILP-08-08 | **Döntések:** 6.12,33

**Feladat:** Testsúly/testméret/aktivitás/regeneráció és abszolút/relatív erő közös nézet.

**Elfogadás:** Nem állít okozati vagy izomtömeg-megőrzési bizonyosságot; hiányt jelöl.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-09-01 – Ajánlási motor és prioritás
**Prioritás:** P1 | **Függőség:** ILP-08-09 | **Döntések:** 7.1–5,12–14,20–23

**Feladat:** Helyi determinisztikus szabályok és konfliktusprioritás, három legfontosabb, kategória, severity, low/medium/high confidence, forrásadat, indoklás.

**Elfogadás:** Biztonsági korlát megelőzi progressziót; hiányos adatnál nem magas bizonyosság; nincs külső AI.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-09-02 – Ajánlás életciklusa
**Prioritás:** P1 | **Függőség:** ILP-09-01 | **Döntések:** 7.15–19,21,34,36

**Feladat:** Előnézet old/new diff, elfogadás/elutasítás/halasztás, opcionális ok, rövid undo, accepted history, elutasítás fingerprint, előtte/utána összevetés.

**Elfogadás:** Elutasított nem ismétlődik releváns új adat nélkül; csak elfogadott látszik; történeti ajánlás változatlan.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-09-03 – Kontextusfüggő felismerések
**Prioritás:** P1 | **Függőség:** ILP-09-02 | **Döntések:** 7.22–30

**Feladat:** Edzés előtt/közben/után, hét/ciklus; kihagyott gyakorlat, pihenő eltérés, időkeret túllépése, sorrend trend, fájdalom szöveg; cél csak ciklus végén.

**Elfogadás:** Nem figyelmeztet időkeret előtt; nem diagnosztizál; sorrend csak elég összehasonlítható adatnál.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-09-04 – Iron Coach felület és szimulátor
**Prioritás:** P1 | **Függőség:** ILP-09-03 | **Döntések:** 7.1–5,12,32–35,8.8

**Feladat:** Ajánlási központ kezdőlapról és Továbbiakból; három fő ajánlás, detail számítások; tervezett volumen/gyakoriság/idő/RIR diff; fejlesztői napló.

**Elfogadás:** Elfogadás előtt nincs write; szimuláció nem biológiai előrejelzés; csak in-app jelzés.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-09-05 – Kereshető tudástár
**Prioritás:** P2 | **Függőség:** ILP-09-04 | **Döntések:** 7.31,8.27

**Feladat:** Magyar RIR, progresszió, mezociklus, volumen stb.; info ikonok; szakmai tartalom ellenőrzött forrással.

**Elfogadás:** Kereshető offline; információs ikon releváns cikkhez vezet; nincs egészségügyi diagnózis.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-10-01 – Kezdőlap és kártyák
**Prioritás:** P1 | **Függőség:** ILP-09-05 | **Döntések:** 8.13–18

**Feladat:** Következő edzés első, heti naptár, aktuális ciklus, fő statok, regeneráció, ajánlások, testsúly, mérföldkövek; ki/be és sorrend.

**Elfogadás:** Sorrend mentett; nincs üdvözlő filler; next workout gomb egyértelmű.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-10-02 – Gyors naplózás és menük
**Prioritás:** P1 | **Függőség:** ILP-10-01 | **Döntések:** 8.8–12,16

**Feladat:** Edzés, testsúly, étkezés, folyadék, aktivitás gyors művelet; Fejlődés aloldal fizikai adatok; Továbbiak linkek.

**Elfogadás:** Két érintéssel elérhető fő napló; gyakorlatkönyvtár és coach külön elérhető.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-10-03 – Egyszerű/haladó beállítások
**Prioritás:** P1 | **Függőség:** ILP-10-02 | **Döntések:** 8.25–28,9.20,27

**Feladat:** Kategóriás settings; rövid kihagyható onboarding; account, sync, export/import, theme és rule config; diszkrét állapot.

**Elfogadás:** Nincs email link vagy projektkulcs mező; onboarding kihagyása nem generál fiktív adatot.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-10-04 – Értesítések és mérföldkövek
**Prioritás:** P1 | **Függőség:** ILP-10-03 | **Döntések:** 7.33–34,8.29–30,9.32

**Feladat:** Olvasott/olvasatlan inbox; heti és releváns edzés előtti coach; opcionális edzés/testsúly reminder push ahol támogatott; PR ünneplés.

**Elfogadás:** Nincs hang/rezgés timer; push opt-in és kikapcsolás; permission denied nem akadály.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-10-05 – Mozgás, hozzáférhetőség, polish
**Prioritás:** P1 | **Függőség:** ILP-10-04 | **Döntések:** 8.2,19–24

**Feladat:** Látványos, de rövid állapotanimációk, reduced motion; 16px input, kontrast, billentyűzet, safe area, kompakt fix sűrűség.

**Elfogadás:** Nincs input zoomot okozó font; fókusz látszik; animáció nem blokkol pipálást.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-11-01 – CI és automatikus éles deployment
**Prioritás:** P0 | **Függőség:** ILP-10-05 | **Döntések:** 9.34–46

**Feladat:** Privát GitHub, Vercel free feltételek, main auto deploy; CI lint/typecheck/unit/integration; elkülönített disposable helyi teszt, nem éles DB.

**Elfogadás:** Sikeres main build deploy; teszt nem ér éles adathoz; hibás CI nem kerül mainre (branch védelem vagy helyi gate).

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-11-02 – Éles OTP és RLS kézi ellenőrzés
**Prioritás:** P0 | **Függőség:** ILP-11-01 | **Döntések:** 9.7–13,40–42

**Feladat:** Fiók, OTP sablon/kód, 429, session refresh, saját adatok, jogosulatlan hozzáférés, privát foto, alkalmazászár ellenőrzése.

**Elfogadás:** Kézi desktop smoke sikeres; RLS helyi integrációs fixture bizonyítja cross-owner tiltást; élő teszt nem módosít régi adatot.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-11-03 – Cutover, tiszta indulás
**Prioritás:** P0 | **Függőség:** ILP-11-02 | **Döntések:** 9.21–23

**Feladat:** Új PWA váltja fel a régi appot a működő alapok elérhetőségekor; nincs import; meglévő Supabase új Pro üres táblák; rollback leírás.

**Elfogadás:** Első bejelentkezés üres napló; régi táblák nem töröltek; kézi ellenőrzés dokumentálva.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-11-04 – Végső ellenőrzés és dokumentáció
**Prioritás:** P1 | **Függőség:** ILP-11-03 | **Döntések:** 9.38–46

**Feladat:** Desktop smoke, offline/reload, backup roundtrip, hiba log redakció, költségellenőrzés, teljes ticket nyomon követés.

**Elfogadás:** Unit/integration zöld; manuális elfogadás rögzítve; iPhone valódi eszköz nem kötelező, kockázat dokumentált.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-12-01 – Apple Health megvalósíthatóság
**Prioritás:** P3 | **Függőség:** ILP-11-04 | **Döntések:** 9.28–29

**Feladat:** Vizsgáld a PWA/natív lehetőségeket, jogosultságokat, költséget; testsúly/testösszetétel/lépés/alvás/aktivitás read import.

**Elfogadás:** Döntési dokumentum, nincs implementáció vagy ígéret amíg jóvá nem hagyott.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.

## ILP-12-02 – Apple Watch és widget spike
**Prioritás:** P3 | **Függőség:** ILP-12-01 | **Döntések:** 9.30–31

**Feladat:** Pihenőidő, sorozatkezelés, következő edzés/ciklus/gyorsindítás; platformkorlát és ingyenes költség vizsgálat.

**Elfogadás:** Támogatási mátrix és prototípus-terv; blokkolt ha natív vagy fizetős megoldás nincs elfogadva.

**Teszt:** az elfogadási feltételeket ellenőrizd automatizált unit/integrációs teszttel, ahol determinisztikus, és dokumentált kézi próbával.
