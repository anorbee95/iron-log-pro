# Apple Health, Apple Watch és widget – megvalósíthatósági döntési dokumentum

ILP-12-01 és ILP-12-02. Dátum: 2026. 12. 22. A dokumentum csak a döntéshez ad alapot: **semmit nem
implementál, és semmit nem ígér.** Bármelyik változathoz a Te jóváhagyásod kell.

## 1. Kiindulópont
- Az Iron Log Pro PWA: Safariban fut, illetve a kezdőképernyőre telepítve.
- Az Apple Health (HealthKit) adatai csak a telefonon vannak. Kizárólag natív iOS/macOS alkalmazás érheti el őket, felhasználói engedéllyel. Weboldal vagy PWA nem fér hozzájuk, és nincs olyan felhőalapú Apple API sem, amelyből szerver olvashatná.
- iOS-en a webalkalmazásnak nincs háttérszinkronja és háttérben végzett letöltése. Push értesítés csak kezdőképernyőre telepített webalkalmazásnak érhető el.
- Widget (WidgetKit) és Apple Watch-alkalmazás (watchOS) csak natív alkalmazás részeként létezhet.

## 2. Apple Health – lehetőségek (ILP-12-01)

| Változat | Mit tud | Költség | Kockázat | Javaslat |
|---|---|---|---|---|
| **A) Parancsok (Shortcuts) → fájl → import az appba** | A „Find Health Samples” művelet testsúlyt, lépést, alvást, aktivitást olvas; JSON vagy CSV fájlt ment; az appba egy új import oldal olvasná be | 0 Ft | Kézi indítás, vagy egy saját automatizálás; a műveletek nevei iOS-verziónként kicsit eltérhetnek | **Javasolt első lépés** |
| B) Parancsok → közvetlen feltöltés (HTTP) | Mint az A), de egy végpontra küld | 0 Ft, de szerveroldali fogadó kellene (pl. Edge Function) | Új szerveroldali komponens, kulcskezelés; RLS-sel összeegyeztetni | Csak az A) után, ha kell |
| C) Kész export app (pl. Health Auto Export) → fájl | Ütemezett export | Egyszeri vagy előfizetéses díj | Harmadik fél kezeli az egészségadatot (lokálisan); fizetős | Nem javasolt (fizetős) |
| D) Saját natív kísérő app (Capacitor vagy Swift) HealthKittel | Automatikus olvasás, háttérben is | Saját eszközre ingyenes Apple-fiókkal is telepíthető, de az aláírás néhány naponta lejár; stabil használathoz Apple Developer Program: évi 99 USD | Natív kód, karbantartás, App Store/TestFlight | Csak ha az A) nem elég |

**Javasolt döntés:** az A) változat. Egy fájlimport oldal (testsúly, lépés, alvás, aktivitás) az app meglévő ellenőrzött importlogikájára építhető.
- **Kizárólag olvas:** az appból semmi nem íródik vissza a Health-be.
- **Kettős rögzítés elkerülése:** a mezők már ma is kézzel is bevihetők, ezért az import egyezés esetén (dátum + típus) kihagyja a már rögzített napot.

## 3. Apple Watch és widget – támogatási mátrix (ILP-12-02)

| Funkció | PWA ma | Natív kísérő app kellene | Megjegyzés |
|---|---|---|---|
| Pihenőidő-visszaszámlálás a telefonon | Igen (hang és rezgés nélkül, döntés szerint) | – | Kész |
| Pihenőidő az órán | Nem | watchOS-app | A Live Activity (zárolt képernyő) is natív |
| Sorozat pipálása az órán | Nem | watchOS-app + telefon-óra kommunikáció | Konfliktuskezelés a helyi piszkozattal |
| Következő edzés / ciklus widget | Nem | iOS-app + WidgetKit | Az adat az app helyi adatbázisából vagy a Supabase-ből jönne |
| Gyorsindítás | Részben: a kezdőképernyő-ikon és a Gyors naplózás | Parancsok + URL (pl. `/edzes`) | 0 Ft: egy Parancsok-ikon közvetlenül az Edzés oldalt nyitja |

**Prototípus-terv (jóváhagyás esetén):**
1. Ingyenes lépés: Parancsok-gyűjtemény, amely az app oldalait nyitja meg (Edzés, Gyors naplózás, Testsúly). Kód nem kell hozzá.
2. Natív kísérő app (Capacitor-alapú, a meglévő webkóddal): HealthKit-olvasás, WidgetKit-widget a következő edzéshez, watchOS pihenőidőzítő. Mérföldkövek:
   - a) a widget csak olvas;
   - b) az óra pihenőidőzítője;
   - c) sorozatpipálás szinkronnal.
3. Költség és fenntartás: évi 99 USD Apple Developer Program a stabil telepítéshez, plusz rendszeres karbantartás az iOS- és watchOS-frissítéseknél.

**Állapot:** ILP-12-01 döntési dokumentum kész. ILP-12-02 **Blocked**, mert natív és/vagy fizetős megoldás kellene, ehhez a Te elfogadásod szükséges (az AC szerint).

## Források (ellenőrizve: 2026. 12. 22.)
- HealthKit csak natív appból érhető el: <https://www.themomentum.ai/blog/do-you-need-a-mobile-app-to-access-apple-health-data>
- iOS PWA-képességek (háttérszinkron, push): <https://firt.dev/notes/pwa-ios/>
- Shortcuts „Find Health Samples”: <https://matthewcassinelli.com/shortcuts/export-heart-rate-data/>
- Apple Developer Program díja: <https://developer.apple.com/programs/enroll/>
- Fejlesztés saját eszközre ingyenes Apple-fiókkal: <https://developer.apple.com/support/compare-memberships>
