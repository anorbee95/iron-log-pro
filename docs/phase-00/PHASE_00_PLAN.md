# Phase 00 – Audit és projektindítás: megvalósítási terv

Állapot: **végrehajtva, módosításokkal** · Készült: 2026. 12. 21.

> A tulajdonos 2026. 12. 21-i döntései (D-11–D-14, `docs/DECISION_LOG.md`) a tervet módosították:
> nincs élő audit és auditszkript, a Supabase üresnek tekintendő, külön `pro` séma készül, és a
> „Completed” státuszhoz elég az ügynök rögzített ellenőrzése. A végrehajtás eredménye a
> `BASELINE_AUDIT.md`, a `CLEAN_START_AND_CUTOVER.md`, a `COST_AND_DEPENDENCIES.md` és a
> `PHASE_00_REPORT_HU.md` fájlban található. Az alábbi szöveg az eredeti, jóváhagyás előtti terv.
Ticketek: ILP-00-01 → ILP-00-02 → ILP-00-03 (soros függőség, mind P0)

## 1. Kiinduló helyzet
- A specifikációs csomag mind a 28 fájlja olvasható (13 dokumentum, 13 fázisprompt, tickets.json, xlsx, idővonal HTML).
- A 75 ticket a tickets.json, a TICKET_BACKLOG.md és a TICKET_BACKLOG.xlsx között egyezik (azonosító, cím, feladat, elfogadás, függőség, prioritás, státusz). Megoszlás: P0 15, P1 57, P2 1, P3 2; státusz: 73 Tervezett, 2 Halasztott (ILP-12-01, ILP-12-02).
- A Phase 00 szándékosan csak olvasó/dokumentációs fázis; alkalmazáskód nem készül.

## 2. Tickets és teendők

### ILP-00-01 – Audit és baseline
Elfogadás: repo és projekt azonosítva; meglévő adat és táblák érintetlenek; az üres Pro névtér terve jóváhagyható.

Mivel a GitHubhoz, a Vercelhez és az éles Supabase-hez nem férhetek hozzá, a következőket készítem el, és Te futtatod:
1. `audit/supabase_readonly_audit.sql`: csak katalóguslekérdezések (táblák, oszlopok, indexek, RLS-állapot, policy-k, függvények, triggerek, storage bucketek, sorok száma táblánként). **Személyes adatsorokat nem kérdez le.** Ehhez nem kell service_role, a Supabase SQL Editorban futtatható.
2. `audit/AUDIT_CHECKLIST.md`: mit kell kimásolni a Supabase Dashboardról (Auth → sign-up engedélyezve?, e-mail OTP sablon, OTP hossza és lejárata, rate limitek, tulajdonos user UUID-ja, SMTP), valamint a Vercel- és GitHub-beállításokról (domain, ág, env változók *nevei* érték nélkül).
3. Opcionálisan: a v6 forráskódja ZIP-ben, titkok nélkül (csak megértéshez, adatimport nincs).
4. Az eredményekből: `docs/phase-00/AUDIT_REPORT.md` (leltár, eltérések, kockázatok).

Ha nem kapok auditbemenetet, a ticket **Blocked (részleges)** marad: a terv elkészül, de a „repo és projekt azonosítva” feltétel nem teljesül.

### ILP-00-02 – Tiszta indulás és cutover terv
Elfogadás: nincs DROP/TRUNCATE; kézi exportútmutató elkészült; az új app nem olvassa a régi naplókat.
1. `docs/phase-00/CLEAN_START_AND_CUTOVER.md`: `pro_` névtér, additív migrációs elv, régi táblák érintetlenek, OTP-sablon és sign-up tiltás sorrendje (a régi app hatásának ellenőrzésével), PWA scope/cache-váltás, rollback (előző deploy + kompatibilis séma).
2. `docs/phase-00/MANUAL_EXPORT_GUIDE.md`: régi adatok kézi mentése a Dashboardról / `pg_dump`-pal, a Te gépeden.
3. Automatikus ellenőrző szkript (`scripts/check-migrations.mjs`) + Vitest-teszt: a `supabase/migrations` mappában nem lehet DROP/TRUNCATE/DELETE/ALTER … DROP, és csak `pro_` objektumokat érinthet. Ez most is futtatható, és a későbbi fázisokban kapuként szolgál.
4. Elhatározandó: `pro_` előtag a `public` sémában (javaslat) vagy külön séma.

### ILP-00-03 – Költség és függőségek ellenőrzése
Elfogadás: aktuális dokumentáció alapján ellenőrizve; fizetős szolgáltatás nincs jóváhagyás nélkül.
1. Webes ellenőrzés hivatalos forrásokból: Supabase Free (adatbázisméret, Storage, egress, Auth e-mail-limit és beépített SMTP-korlát, projekt szüneteltetése inaktivitáskor), Vercel Hobby (használati feltételek), GitHub privát repo/Actions percek.
2. `docs/phase-00/COST_AND_DEPENDENCIES.md`: korlátok, blokkolók (pl. a beépített e-mail-küldés alacsony óránkénti limitje miatt saját SMTP kellhet), fotótárhely-becslés, npm-függőségek licenc- és verziólistája (Vite, React, Tailwind, shadcn/ui, supabase-js, idb, PWA plugin, Vitest).

## 3. Közös kimenetek
- `tracking/tickets.json` (angol státuszokkal, a 75 ticket összes kötelező mezőjével) és `docs/DEVELOPMENT_REPORT.md`.
- `README.md` (projektstruktúra, telepítés, mi jön később).
- `Iron_Log_Pro_Phase_00.zip` + magyar fázisjelentés, majd megállok.

## 4. Ellenőrzés ebben a fázisban
- A migrációs biztonsági szkript tesztjei: `npm run test` (valódi eredménnyel).
- typecheck/lint/build: „nem alkalmazható, még nincs alkalmazáskód” – nem jelölöm sikeresnek.
- Kézi ellenőrzés: dokumentumok és auditszkript átnézése; az SQL-t egy helyi, eldobható PostgreSQL-en szintaktikailag lefuttatom.

## 5. Tőled szükséges
- Az auditszkript eredménye és a checklist kitöltése (titkos kulcsok és személyes adatok nélkül).
- Döntés: `pro_` előtag vagy külön séma.
- Döntés: ki végzi a „Completed” előtti kézi ellenőrzést.
