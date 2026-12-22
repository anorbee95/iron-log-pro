# Iron Log Pro – összekötési útmutató (Supabase, GitHub, Vercel)

Ezt a dokumentumot fázisonként frissítem. A projekt ezek nélkül is fejleszthető és tesztelhető;
az alábbi lépéseket Te végzed el, amikor élesíteni szeretnél. Titkos kulcsot (service_role,
adatbázis-jelszó) soha ne tegyél a repóba, a `.env` fájlba vagy a Vercel `VITE_` változóiba.

Állapot: **Phase 11 (1.0.0)** – 7 migráció. **Az élesítés lépésről lépésre: [`ELESITES_HU.md`](ELESITES_HU.md)** (ellenőrzőlista, átállás, visszaállítás, költségek). Csak olvasó éles ellenőrzés: `supabase/checks/live_readonly_checks.sql`. Supabase nélkül az app „helyi módban” fut (belépés és szinkron nélkül).

## 1. Supabase-projekt kiválasztása
- **Döntés (2026. 12. 21.): a meglévő projekt marad, csak a tartalmát törlöd.** Ha a projekt
  2026. június 3. előtt készült, ingyenes csomagon is szerkeszthető marad az Auth e-mail-sablon
  (ez kell az OTP-kódhoz). Új projektnél ehhez saját SMTP kell (lásd 3. lépés).
- Jegyezd fel (nem a repóba): projekt URL, publishable key (`sb_publishable_…`).

## 2. Régi tartalom törlése (a Te döntésed, visszafordíthatatlan)
- Ha bármire szükség lehet még: előtte exportálj (Table Editor → Export to CSV, vagy
  `supabase db dump`), és a Storage-fájlokat töltsd le.
- Töröld a régi táblákat, függvényeket, policy-kat és bucketeket. Az `auth` és `storage`
  rendszersémákat **ne** töröld.
- A régi auth-felhasználókat törölheted; a tulajdonost a 4. lépésben hozod létre.

## 3. E-mail (OTP-kód)
- Authentication → Sign In / Providers → Email: Email provider bekapcsolva,
  **„Allow new users to sign up” kikapcsolva**.
- Authentication → Emails → Templates: a *Magic link or OTP* és a *Confirm sign up* sablonban
  csak a kód szerepeljen, link ne. Javasolt szöveg:
  `<p>Iron Log Pro belépési kód: <strong>{{ .Token }}</strong></p><p>A kód 10 percig érvényes.</p>`
- Email OTP expiration: 600 másodperc (javaslat).
- Ha a sablon nem szerkeszthető, vagy a beépített küldő limitje (2 e-mail/óra) zavar:
  Authentication → Emails → SMTP Settings → saját SMTP (pl. ingyenes Resend vagy Brevo fiók).
  Ehhez a döntésed kell.

## 4. Tulajdonos fiók
- Authentication → Users → Add user → Create new user: a saját e-mail-címed,
  „Auto Confirm User” bekapcsolva, jelszó nélkül vagy véletlen jelszóval (nem használjuk).
- Másold ki a felhasználó UUID-ját. A migrációk után (5. lépés) futtasd az SQL Editorban:
  `insert into pro.owner_access (owner_uid) values ('<SAJÁT-UUID>');`
- Csak ez az egy fiók léphet be: a többi bejelentkezést az app azonnal kilépteti, és az adatbázis sem ad nekik semmit.

## 5. Adatbázis-migrációk (Phase 02-től)
- A fájlok helye: `supabase/migrations/`. Futtatás **sorrendben, fájlnév szerint**, egyszer:
  - A) SQL Editorban: fájlonként bemásolva és futtatva; vagy
  - B) saját gépről Supabase CLI-vel: `supabase link --project-ref <ref>` majd `supabase db push`.
- Futtatás előtt: `npm run check:migrations` (ellenőrzi, hogy nincs DROP/TRUNCATE/DELETE, és csak a `pro` sémát érinti).
- Integrations → Data API → Settings → **Exposed schemas**: add hozzá a `pro` sémát. Enélkül a szinkron 406/404 hibát ad.

| # | Fájl | Mit csinál | Fázis |
|---|---|---|---|
| 1 | `20261221120000_pro_schema_and_owner_gate.sql` | `pro` séma, tulajdonosi lista, `is_owner()`, `whoami()` | 02 |
| 2 | `20261221120100_pro_sync_infrastructure.sql` | változásnapló, mutációnapló, szerveroldali triggerek, LWW, aznapi edzés szabály | 02 |
| 3 | `20261221120200_pro_core_tables.sql` | 33 adattábla, megkötések, RLS, jogosultságok (generált) | 02 |
| 4 | `20261221120300_pro_sync_rpc.sql` | `sync_push`, `sync_pull` (generált) | 02 |
| 5 | `20261221120400_pro_storage_photos.sql` | privát `pro-photos` bucket és tulajdonosi szabályok | 02 |
| 6 | `20261221130000_pro_plans_without_cycle.sql` | terv ciklus nélkül is ütemezhető; profil: kerülendő mozgásminták | 04 |
| 7 | `20261221140000_pro_body_goals_and_breaks.sql` | testsúly-mérföldkövek a profilban; kihagyás kategóriája (betegség/szabadság/egyéb) | 08 |

Mindegyik fájl többször is lefuttatható (idempotens), és nem töröl semmit.
Futtatás után ellenőrzés az SQL Editorban:
`select count(*) from information_schema.tables where table_schema = 'pro';` → 36

## 6. GitHub
- Hozz létre egy **privát** repót. A fázis-ZIP tartalmát másold bele (a `.env` nincs benne),
  majd: `git init && git add . && git commit -m "Phase NN" && git push`.
- Az ingyenes csomagban privát repón nincs ágvédelem. Kapcsold be a mellékelt ellenőrzést, ami push előtt lefut:
  `git config core.hooksPath .githooks` (typecheck, lint, verify, build).
- A CI-workflow (`.github/workflows/ci.yml`) push után automatikusan fut; az Actions perckeret
  privát repón havi 2000 perc.

## 7. Vercel
- Add New → Project → a GitHub-repó importálása. A beállításokat a repóban lévő `vercel.json`
  adja (Vite, `npm run build`, `dist`, SPA-átirányítás, cache- és biztonsági fejlécek).
- Environment Variables (Production): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`.
  Más kulcsot ne adj meg.
- Supabase → Authentication → URL Configuration: Site URL = a Vercel-domain.
- Ha a régi app ugyanazon a domainen futott PWA-ként: a telefonon töröld a régi kezdőképernyő-ikont, majd telepítsd újra.

## 8. Helyi adatbázis-tesztek (opcionális, a saját gépeden)
Egy eldobható helyi PostgreSQL 16-ra lefuttatja az összes migrációt kétszer, és ellenőrzi a jogosultságokat és a szinkront:
`ILP_TEST_PG=postgresql://<felhasználó>@localhost/postgres npm run test:db`
Soha ne adj meg itt éles Supabase-kapcsolatot.

## 9. Helyi futtatás (szolgáltatások nélkül)
```bash
npm ci
npm run dev        # fejlesztői szerver: http://localhost:5173
npm run build && npm run preview   # éles build helyben, PWA-val
```

## 10. Ellenőrzés élesítés után (Phase 11 részletezi)
Belépés kóddal, kijelentkezés, offline mód, szinkron, és a regisztráció tiltásának próbája egy másik e-mail-címmel.
