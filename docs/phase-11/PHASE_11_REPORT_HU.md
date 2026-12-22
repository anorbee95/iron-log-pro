# Phase 11 – Élesítési előkészítés és végső ellenőrzés (1.0.0)

Dátum: 2026. 12. 22. A GitHubhoz, a Vercelhez és a Supabase-hez nem nyúltam (D-11). Minden élő lépést Te végzel el, a `docs/setup/ELESITES_HU.md` alapján.

## Elkészült
- **Élesítési útmutató** (`docs/setup/ELESITES_HU.md`):
  - sorrend: Supabase → GitHub → Vercel;
  - 15 lépéses kézi éles ellenőrzőlista;
  - átállás, visszaállítás, költségek, hibaelhárítás.
- **Csak olvasó éles ellenőrzés** (`supabase/checks/live_readonly_checks.sql`): 8 lekérdezés, ezeket ellenőrzi:
  - RLS minden táblán;
  - az anon szerepkörnek nincs jogosultsága;
  - nincs közvetlen törlési jog;
  - 1 tulajdonos;
  - a fotótároló privát;
  - a tárolószabályok;
  - a szinkronfüggvények jogosultságai.

  Az adatbázis-teszt lefuttatja egy eldobható adatbázison, és azt is ellenőrzi, hogy minden utasítás `SELECT`.
- **CI két jobbal:**
  - kód: typecheck, lint, tesztek, build;
  - adatbázis: eldobható PostgreSQL 16, migrációs őr, adatbázistesztek.

  Éles kulcs nincs benne. Privát repón ingyenes csomagban nincs ágvédelem; helyette a helyi pre-push kapu véd.
- **Helyi hibanapló** (Adatkezelés → Hibanapló):
  - legfeljebb 30 bejegyzés, csak az eszközön;
  - e-mail-cím, token, kulcs és belépési kód kitakarva;
  - másolható és törölhető.

  Az app nem küld hibát külső szolgáltatásnak.
- **Apple-megvalósíthatóság** (`docs/feasibility/APPLE_HU.md`):
  - a HealthKit csak natív appból érhető el;
  - ingyenes javaslat: Parancsok-export → fájlimport (még nincs implementálva, jóváhagyás kell);
  - Watch és widget csak natív appal (évi 99 USD) → Blocked.
- Verzió: **1.0.0**.

## Ticketek
| Ticket | Állapot | Miért |
|---|---|---|
| ILP-11-01 CI és deploy | Review | Előkészítve és helyben lefuttatva; az első pusht és deployt Te végzed |
| ILP-11-02 Éles OTP és RLS | Review | A tulajdonosok közötti tiltást a helyi adatbázisteszt bizonyítja; az élő ellenőrzés a Te feladatod (ELESITES §5) |
| ILP-11-03 Átállás | Review | Dokumentálva; az első belépés üres naplóját élesben Te ellenőrzöd |
| ILP-11-04 Végső ellenőrzés | Completed | Lásd az eredményeket lent |
| ILP-12-01 Apple Health | Completed | A döntési dokumentum kész; implementáció nincs |
| ILP-12-02 Watch/widget | Blocked | Natív és fizetős megoldáshoz a Te jóváhagyásod kell |

## Ténylegesen lefuttatott ellenőrzések (2026. 12. 22.)
- Tiszta `npm ci` → typecheck ✔ → lint (0 figyelmeztetés) ✔.
- `npm run verify` háromszor: titokkeresés (193 fájl tiszta), migrációs őr, séma, tracking ✔.
  - **250 teszt sikeres** (17 kihagyott: a Vitest-futás adatbázistesztjei, ezek külön futnak).
- `test:db` eldobható PostgreSQL 16-on: **17/17 sikeres**.
- Build ✔. A `dist` titokkeresése tiszta (6 fájl).
- Headless Chrome vizuális és PWA-ellenőrzés: **993 ellenőrzés, 0 hiba** (D-14).
- A CI-workflow YAML szintaktikailag helyes. Magukat a GitHub Actions-futásokat nem futtattam: nem csatlakozhattam.

## Nem végeztem el (őszintén)
- Valódi iPhone-on nem teszteltem; csak headless Chrome-ban, iPhone-méretű nézettel.
  Kockázat: Safari-specifikus eltérések (PWA-telepítés, alkalmazászár, értesítések). Az élesítés után a 15 lépéses lista telefonon is ajánlott.
- Élő Supabase, GitHub és Vercel: semmit nem futtattam rajtuk.
