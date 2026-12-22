# Iron Log Pro – élesítés lépésről lépésre (Supabase, GitHub, Vercel)

Ez a dokumentum az élesítés teljes menete. A projektet a fejlesztés során egyik szolgáltatáshoz sem
kötöttem hozzá: minden lépést Te végzel el. Részletes referencia a `SETUP_GUIDE_HU.md` fájlban van.

**Sorrend:** 1. helyi ellenőrzés → 2. Supabase → 3. GitHub → 4. Vercel → 5. első éles ellenőrzés →
6. átállás a régi appról. Visszaállítás (rollback): 7. pont.

**Soha ne:**
- tegyél `service_role` kulcsot, secret kulcsot vagy adatbázis-jelszót a repóba, a `.env` fájlba vagy Vercel-változóba;
- futtass teszteket az éles adatbázison (az automatikus tesztek egy eldobható helyi vagy CI-adatbázist használnak);
- futtass `DROP`, `TRUNCATE` vagy `DELETE` utasítást a migrációk helyett.

Időigény: kb. 60–90 perc.

---

## 1. Helyi ellenőrzés (10 perc)

1. Csomagold ki az `Iron_Log_Pro_Final.zip` fájlt egy mappába. **Node.js 22.22.2 vagy újabb 22-es (vagy 24.15+) kell** – a tesztkörnyezet (jsdom) ennél régebbin nem indul. Ellenőrzés: `node -v`. Frissítés Windowson: <https://nodejs.org> → LTS telepítő, vagy `winget upgrade OpenJS.NodeJS.LTS`. Régebbi Node esetén az `npm ci` érthető hibával leáll (`engine-strict`).
2. A mappában futtasd:
   ```bash
   npm ci
   npm run typecheck && npm run lint && npm run verify && npm run build
   ```
   Mind zöld legyen. A `verify` az egység- és integrációs teszteket, a titokkeresést,
   a migrációs őrt és a sémaellenőrzést is lefuttatja.
3. Opcionális: `npm run preview` → <http://localhost:4173>. Supabase-adatok nélkül az app helyi módban
   fut (belépés és szinkron nélkül). Így kipróbálhatod, mielőtt bármit élesítesz.

---

## 2. Supabase (25–35 perc)

### 2.1 Projekt
- A meglévő projektet használod (D-18 döntés). Jegyezd fel valahová, **ne a repóba**:
  - **Project URL**: Project Settings → Data API;
  - **Publishable key** (`sb_publishable_…`): Project Settings → API Keys.
- Ingyenes csomag – amit tudni érdemes (ellenőrizve: 2026. 12. 22., <https://supabase.com/pricing>):
  - 500 MB adatbázis, 1 GB fájltár, 5 GB adatforgalom;
  - **az ingyenes projekt egy hét inaktivitás után szünetel.**
    Ha egy hétnél tovább nem használod az appot, a Supabase-irányítópulton kell újraindítanod (Restore).
    Addig az app offline működik, a szinkron pedig vár.

### 2.2 Régi tartalom (a Te döntésed)
- A D-11 döntés szerint a projekt tartalmát Te törlöd.
- Előtte exportáld, amire még szükséged lehet:
  - Table Editor → Export to CSV, vagy `supabase db dump`;
  - a Storage-fájlokat töltsd le.
- Az `auth` és `storage` rendszersémát ne töröld. A régi táblák törlése nem kötelező: az új app csak a `pro` sémát használja.

### 2.3 Bejelentkezés e-mailben kapott kóddal
1. Authentication → Sign In / Providers → **Email**:
   - a provider bekapcsolva;
   - **„Allow new users to sign up”: KI**.
2. Authentication → Emails → Templates → **Magic link or OTP** (és **Confirm sign up**): töröld a linket, csak a kód maradjon:
   ```html
   <p>Iron Log Pro belépési kód: <strong>{{ .Token }}</strong></p>
   <p>A kód 10 percig érvényes. Ha nem te kérted, hagyd figyelmen kívül.</p>
   ```
3. Email OTP expiration: **600** másodperc.
4. A beépített levélküldő óránként csak kevés levelet küld. Ha sokszor kérsz kódot, az app „Túl sok kérés” üzenetet ad; ilyenkor várj.
   Saját SMTP-t (pl. ingyenes Resend vagy Brevo) csak akkor állíts be, ha zavar. Ez új szolgáltatás, a Te döntésed.

### 2.4 Tulajdonosi fiók
1. Authentication → Users → **Add user → Create new user**:
   - a saját e-mail-címed;
   - **Auto Confirm User: BE**;
   - jelszó nem kell.
2. Másold ki a felhasználó **UUID**-ját.

### 2.5 Migrációk (sorrendben, egyszer)
A fájlok helye: `supabase/migrations/`. Mindegyik csak új objektumot hoz létre a `pro` sémában; ismételt futtatásnál nem változtat semmin, és nem töröl.

| # | Fájl |
|---|---|
| 1 | `20261221120000_pro_schema_and_owner_gate.sql` |
| 2 | `20261221120100_pro_sync_infrastructure.sql` |
| 3 | `20261221120200_pro_core_tables.sql` |
| 4 | `20261221120300_pro_sync_rpc.sql` |
| 5 | `20261221120400_pro_storage_photos.sql` |
| 6 | `20261221130000_pro_plans_without_cycle.sql` |
| 7 | `20261221140000_pro_body_goals_and_breaks.sql` |

Két lehetőséged van:
- **A) SQL Editor:** New query → a fájl teljes tartalmának bemásolása → **Run**. Fájlonként, a fenti sorrendben.
- **B) Supabase CLI** a saját gépeden: `supabase link --project-ref <ref>`, majd `supabase db push`.

### 2.6 A `pro` séma elérhetővé tétele
Integrations → **Data API** → Settings → **Exposed schemas**: add hozzá a `pro` sémát, majd mentsd.
Enélkül a szinkron 406-os vagy 404-es hibát ad.

### 2.7 Tulajdonos engedélyezése
SQL Editorban (a 2.4. pontban kimásolt UUID-dal):
```sql
insert into pro.owner_access (owner_uid) values ('<SAJÁT-UUID>');
```

### 2.8 Csak olvasó ellenőrzés
Futtasd a `supabase/checks/live_readonly_checks.sql` fájlt az SQL Editorban.
Minden utasítása `SELECT`, tehát semmit nem módosít. Az elvárt eredmények a fájlban, a lekérdezések felett vannak:
- 36 tábla;
- nincs RLS nélküli tábla;
- az anon szerepkörnek 0 jogosultsága van;
- 0 közvetlen törlési jog;
- 1 tulajdonos;
- privát fotótároló;
- 4 tárolószabály;
- a szinkronfüggvények anonim felhasználónak nem futtathatók.

A szkriptet az automatikus adatbázisteszt is lefuttatja egy eldobható adatbázison, így a lekérdezések és az elvárások ellenőrzöttek.

---

## 3. GitHub (10 perc)

1. Hozz létre egy **privát** repót, pl. `iron-log-pro`. README, licenc és .gitignore nélkül.
2. A kicsomagolt mappában:
   ```bash
   git init -b main
   git add .
   git commit -m "Iron Log Pro 1.0"
   git remote add origin git@github.com:<felhasználó>/iron-log-pro.git
   git push -u origin main
   ```
   A `.env*` fájlokat a `.gitignore` kizárja; csak a `.env.example` kerül fel, értékek nélkül.
3. **Helyi kapu push előtt:**
   ```bash
   git config core.hooksPath .githooks
   ```
   Ingyenes csomagban privát repón nincs ágvédelem. Ez a beállítás push előtt lefuttatja a typechecket, a lintet, a verifyt és a buildet, így hibás kód nem kerül a `main` ágra.
4. A CI (`.github/workflows/ci.yml`) minden push után két jobot futtat:
   - `verify`: typecheck, lint, tesztek, build;
   - `database`: eldobható PostgreSQL 16 konténer, migrációs őr és adatbázistesztek.

   Éles kulcsot a CI nem kap és nem használ.
5. Költség: privát repón az Actions havi ingyenes kerettel fut. Egy CI-futás néhány perc; a keretet a Billing oldalon látod.

---

## 4. Vercel (10 perc)

1. **Add New → Project →** a GitHub-repó importálása. A beállításokat a repóban lévő `vercel.json` adja:
   - Vite, `npm run build`, kimenet: `dist`;
   - SPA-átirányítás;
   - a service worker nem cache-elődik;
   - biztonsági fejlécek.
2. **Environment Variables**: kizárólag a **Production** környezethez add meg:
   - `VITE_SUPABASE_URL` = a projekt URL-je;
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = a `sb_publishable_…` kulcs.

   A Preview környezethez **ne** add meg őket. Így a pull requestek előnézetei helyi módban futnak, és nem érik el az éles adatbázist.
3. **Deploy.** Utána minden `main` push automatikusan élesít.
4. Supabase → Authentication → **URL Configuration**:
   - **Site URL** = a Vercel-domain (pl. `https://iron-log-pro.vercel.app`);
   - Redirect URLs: ugyanez.
5. Csomag: a Vercel Hobby ingyenes, de csak személyes, nem kereskedelmi használatra szól. Ez illik ehhez az apphoz.

---

## 5. Első éles ellenőrzés (ILP-11-02) – asztali böngészőben, kb. 20 perc

Pipáld ki és jegyezd fel a dátumot. Az élő ellenőrzés csak az új, üres `pro` táblákba ír; régi adatot nem érint.

| # | Lépés | Elvárt eredmény |
|---|---|---|
| 1 | Nyisd meg a Vercel-URL-t | Belépési képernyő, magyar szöveg, fejlécben nincs „Helyi” jelzés |
| 2 | Add meg a saját e-mail-címed, kérj kódot | E-mail **csak kóddal**, link nélkül |
| 3 | Írj be szándékosan hibás kódot | „A kód hibás vagy lejárt” |
| 4 | Írd be a helyes kódot | Belépés; **üres napló** (tiszta indulás) |
| 5 | Kérj gyorsan többször egymás után kódot | „Túl sok kérés” jellegű üzenet, az app nem omlik össze |
| 6 | Egy másik böngészőben próbálj belépni egy idegen e-mail-címmel | Nem jön kód; az app ezt írja: „Ehhez az e-mail-címhez nem tartozik belépési jogosultság.” |
| 7 | Hozz létre egy edzéstervet, indíts és fejezz be egy edzést | Adatkezelés → Szinkronizálás: „Minden mentve”, 0 függő módosítás |
| 8 | Supabase → Table Editor → `pro.sessions` | Pontosan 1 sor a te azonosítóddal |
| 9 | Töltsd újra az oldalt; másnap nyisd meg újra | Bejelentkezve maradsz (a munkamenet frissül), az adatok megvannak |
| 10 | Fejlesztői eszközök → Network: Offline, rögzíts testsúlyt, majd kapcsold vissza | Offline működik; visszakapcsolás után szinkronizál |
| 11 | Tölts fel egy fotót (Fejlődés → Fotók) | Megjelenik; Storage → `pro-photos/<UUID>/…` alatt látszik |
| 12 | Másold ki a fájl nyilvános URL-jét (`/storage/v1/object/public/pro-photos/...`) és nyisd meg privát ablakban | **Hiba (400 vagy 404)** – a tároló privát |
| 13 | Beállítások → Alkalmazászár bekapcsolása (ahol a böngésző támogatja) | Újranyitáskor feloldást kér |
| 14 | Adatkezelés → JSON-mentés, majd Visszaállítás előnézete ugyanabból a fájlból | Az előnézet a helyes darabszámokat mutatja; visszaállításkor előbb az aktuális állapot is letöltődik (`elotte-…json`) |
| 15 | Adatkezelés → Hibanapló | Nincs benne e-mail-cím, kód vagy token |

A sorok közötti jogosultságot (egyik tulajdonos sem éri el a másik adatát) az automatikus adatbázistesztek bizonyítják két teszttulajdonossal. Ezt élesben nem kell egy második fiókkal kipróbálnod.

---

## 6. Átállás a régi appról (ILP-11-03)

1. Ha a régi app **ugyanazon a domainen** futott: telefonon töröld a régi kezdőképernyő-ikont, nyisd meg az új URL-t Safariban, majd Megosztás → **Főképernyőhöz adás**.
2. Ha **új domainen** fut: a régi Vercel-projektet egy ideig hagyd meg (rollbackhez), később törölheted.
3. Régi adat importja nincs (döntés szerint). Az új app üres naplóval indul.
4. Írd fel az átállás dátumát.

---

## 7. Visszaállítás (rollback)

- **Kód:** Vercel → Deployments → az előző működő deploy → **Promote to Production**. Pár másodperc.
- **Adatbázis:** a migrációk csak hozzáadnak, ezért az előző appverzió is működik velük; adatbázis-visszaállítás nem kell.
- **Adat:** ha valami elromlott, az app JSON-mentéséből állíts vissza (Adatkezelés). Éles adatbázisra soha ne állíts vissza mentés nélkül.

---

## 8. Költségek – összefoglaló (ellenőrizve: 2026. 12. 22.)

| Szolgáltatás | Csomag | Mire figyelj |
|---|---|---|
| Supabase | Free | 500 MB adatbázis, 1 GB fájl, 5 GB forgalom; **egy hét inaktivitás után szünetel** |
| Vercel | Hobby | Ingyenes, csak személyes, nem kereskedelmi célra |
| GitHub | Free | Privát repó; Actions havi ingyenes kerettel, ágvédelem nélkül (helyi kapu: 3.3) |
| E-mail | Supabase beépített | Alacsony óránkénti limit; saját SMTP csak a Te döntéseddel |

Fizetős szolgáltatás nincs a rendszerben.

---

## 9. Hibaelhárítás

| Tünet | Ok és teendő |
|---|---|
| Szinkron 406/404 | A `pro` séma nincs az Exposed schemas között (2.6) |
| „Ez a fiók nem tulajdonos” | Hiányzik az `owner_access` sor, vagy rossz UUID (2.7) |
| Linket kapsz kód helyett | Rossz e-mail-sablon (2.3); mindkét sablont állítsd át |
| Hetek után nem szinkronizál | A Supabase-projekt szünetel: Dashboard → Restore project |
| Régi felület jelenik meg | A PWA régi gyorsítótára: zárd be teljesen és nyisd újra, vagy telepítsd újra a kezdőképernyőre |
| Fotó nem töltődik fel | A `pro-photos` bucket hiányzik (5. migráció), vagy offline vagy; a fotó az eszközön vár |

## 10. Későbbi frissítések
- Új funkció: módosítás helyben → `npm run verify` → commit → push. A `main` ág automatikusan élesedik.
- Új adatbázis-migráció: új fájl a `supabase/migrations/` mappában (csak hozzáadó). Előtte `npm run check:migrations`, utána futtatás az SQL Editorban (2.5).
- Erre mindig a frissítés után kerüljön sor, a régi adat megtartásával.
