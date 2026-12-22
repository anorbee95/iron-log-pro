# Fejlesztési ütemterv

## 00 – Audit és projektindítás
Leltár, döntések, tiszta indulás és kockázatok. 3 ticket. Belépési feltétel: előző fázis kézi ellenőrzése és tesztje; kilépés: saját ticket AC-k, működő build, dokumentált kézi ellenőrzés.
- ILP-00-01 Audit és baseline
- ILP-00-02 Tiszta indulás és cutover terv
- ILP-00-03 Költség és függőségek ellenőrzése
## 01 – Alapok és design system
React PWA, navigáció, képernyőkeret. 4 ticket. Belépési feltétel: előző fázis kézi ellenőrzése és tesztje; kilépés: saját ticket AC-k, működő build, dokumentált kézi ellenőrzés.
- ILP-01-01 React/TS/Vite projektváz
- ILP-01-02 Arculati alapok és logókoncepció
- ILP-01-03 Mobil és desktop alkalmazáskeret
- ILP-01-04 Telepíthető PWA
## 02 – Auth, adatbázis és offline sync
Biztonságos egyfiókos adatkezelés. 7 ticket. Belépési feltétel: előző fázis kézi ellenőrzése és tesztje; kilépés: saját ticket AC-k, működő build, dokumentált kézi ellenőrzés.
- ILP-02-01 Pro adatmodell és migrációk
- ILP-02-02 OTP-only belépés
- ILP-02-03 Eszközalapú alkalmazászár
- ILP-02-04 IndexedDB adatmodell
- ILP-02-05 Idempotens szinkron
- ILP-02-06 Szinkron státusz és manuális mentés
- ILP-02-07 Verziózott backup és restore
## 03 – Gyakorlatok és felszerelés
Ellenőrzött katalógus és eszközlogika. 7 ticket. Belépési feltétel: előző fázis kézi ellenőrzése és tesztje; kilépés: saját ticket AC-k, működő build, dokumentált kézi ellenőrzés.
- ILP-03-01 Gyakorlatkatalógus és seed
- ILP-03-02 Gyakorlatadatlap és média
- ILP-03-03 Saját gyakorlat és preferencia
- ILP-03-04 Keresés és szűrés
- ILP-03-05 Felszerelésleltár
- ILP-03-06 Súlykalkulátor
- ILP-03-07 Helyettesítő gyakorlatok
## 04 – Edzéstervszerkesztő
Verziózott program és ütemezés. 7 ticket. Belépési feltétel: előző fázis kézi ellenőrzése és tesztje; kilépés: saját ticket AC-k, működő build, dokumentált kézi ellenőrzés.
- ILP-04-01 Profil, célok, prioritások
- ILP-04-02 Terv CRUD és archiválás
- ILP-04-03 Nap és gyakorlat szerkesztő
- ILP-04-04 Szuperszett és terhelési módok
- ILP-04-05 Tervverzió és immutable snapshot
- ILP-04-06 Ütemezés és spontán edzés
- ILP-04-07 Időbecslés és tervellenőrzés
## 05 – Mezociklus és edzésmotor
Szabályalapú generálás és progresszió. 8 ticket. Belépési feltétel: előző fázis kézi ellenőrzése és tesztje; kilépés: saját ticket AC-k, működő build, dokumentált kézi ellenőrzés.
- ILP-05-01 Mezociklus életciklus
- ILP-05-02 Makrociklus és célmérföldkő
- ILP-05-03 RIR felülírás és napló típus
- ILP-05-04 Dupla progresszió
- ILP-05-05 Trend, stagnálás, terheléscsökkentés
- ILP-05-06 Módszertani profilok
- ILP-05-07 Helyi tervgenerátor
- ILP-05-08 Ciklusértékelés és új terv
## 06 – Edzésélmény
Teljes offline edzésnapló és időzítés. 8 ticket. Belépési feltétel: előző fázis kézi ellenőrzése és tesztje; kilépés: saját ticket AC-k, működő build, dokumentált kézi ellenőrzés.
- ILP-06-01 Egygombos edzésindítás
- ILP-06-02 Bemelegítő sorozatok
- ILP-06-03 Aktív edzés lista és fókusz
- ILP-06-04 Sorozat gyorsbevitel
- ILP-06-05 Pihenőidő sticky
- ILP-06-06 Tényleges munka- és pihenőidő
- ILP-06-07 Aktív draft helyreállítás
- ILP-06-08 Lezárás, összefoglaló és szerkesztés
## 07 – Statisztika
Összehasonlítás, rekord, jelentés. 6 ticket. Belépési feltétel: előző fázis kézi ellenőrzése és tesztje; kilépés: saját ticket AC-k, működő build, dokumentált kézi ellenőrzés.
- ILP-07-01 Alapmutatók és naptár
- ILP-07-02 Gyakorlatgrafikonok
- ILP-07-03 Rekordmotor és gyűjtemény
- ILP-07-04 Izomcsoportlista és volumen
- ILP-07-05 Heti/ciklus/éves jelentés
- ILP-07-06 Fix statisztikai dashboard és export
## 08 – Fizikai fejlődés és életmód
Mérések, fotók, táplálkozás, aktivitás. 9 ticket. Belépési feltétel: előző fázis kézi ellenőrzése és tesztje; kilépés: saját ticket AC-k, működő build, dokumentált kézi ellenőrzés.
- ILP-08-01 Testsúlynapló és célok
- ILP-08-02 Testméret és összetétel
- ILP-08-03 Privát fotógaléria
- ILP-08-04 Fotó-összehasonlító
- ILP-08-05 Regeneráció edzésnapon
- ILP-08-06 Kihagyási időszak és megjegyzés
- ILP-08-07 Táplálkozás és saját ételek
- ILP-08-08 Aktivitás és folyadék
- ILP-08-09 Fizikai és heti életmód összefoglaló
## 09 – Iron Coach
Ajánlások és döntéstámogatás. 5 ticket. Belépési feltétel: előző fázis kézi ellenőrzése és tesztje; kilépés: saját ticket AC-k, működő build, dokumentált kézi ellenőrzés.
- ILP-09-01 Ajánlási motor és prioritás
- ILP-09-02 Ajánlás életciklusa
- ILP-09-03 Kontextusfüggő felismerések
- ILP-09-04 Iron Coach felület és szimulátor
- ILP-09-05 Kereshető tudástár
## 10 – Dashboard és UX
Személyre szabás, értesítések, finomhangolás. 5 ticket. Belépési feltétel: előző fázis kézi ellenőrzése és tesztje; kilépés: saját ticket AC-k, működő build, dokumentált kézi ellenőrzés.
- ILP-10-01 Kezdőlap és kártyák
- ILP-10-02 Gyors naplózás és menük
- ILP-10-03 Egyszerű/haladó beállítások
- ILP-10-04 Értesítések és mérföldkövek
- ILP-10-05 Mozgás, hozzáférhetőség, polish
## 11 – Élesítés és ellenőrzés
Automatikus deployment, kézi ellenőrzés. 4 ticket. Belépési feltétel: előző fázis kézi ellenőrzése és tesztje; kilépés: saját ticket AC-k, működő build, dokumentált kézi ellenőrzés.
- ILP-11-01 CI és automatikus éles deployment
- ILP-11-02 Éles OTP és RLS kézi ellenőrzés
- ILP-11-03 Cutover, tiszta indulás
- ILP-11-04 Végső ellenőrzés és dokumentáció
## 12 – Opcionális Apple-integráció
Megvalósíthatóság, csak később. 2 ticket. Opcionális, külön döntés szükséges.
- ILP-12-01 Apple Health megvalósíthatóság
- ILP-12-02 Apple Watch és widget spike
