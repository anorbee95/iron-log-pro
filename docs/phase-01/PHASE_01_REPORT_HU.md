# Phase 01 – fázisjelentés

Dátum: 2026. 12. 21. · Archívum: `Iron_Log_Pro_Phase_01.zip`

## 1. Vezetői összefoglaló
Elkészült a működő alkalmazásváz. Része a design system (grafit/lime, sötét, világos és rendszertéma, négy akcentusszín, csökkentett mozgás), a mobil alsó menü és a desktop navigációs sáv, valamint a telepíthető, offline is megnyíló PWA. Az app Supabase nélkül, helyben fut. Mindegyik oldal valós vagy kifejezetten üres állapotot mutat, kitalált adat nincs benne.

## 2. Kész ticketek
ILP-00-01 (a jóváhagyásod után), ILP-01-01, ILP-01-02, ILP-01-03, ILP-01-04 – mind **Completed**.

## 3. Hátralévő ticketek
68 Planned, 2 Deferred.

## 4. Megvalósított funkcionalitás
- Az öt fő menüpont fix sorrendben, mobilon alul, desktopon oldalsávban. A Továbbiak minden aloldala elérhető.
- A kezdőlapon a valós dátum és a heti naptár látható, minden más kártya üres állapotot mutat.
- Beállítások: téma, akcentusszín és animációk; mentés után a választás azonnal érvényesül. Itt választhatsz a logókoncepciók közül is.
- Magyar szám- és dátumformázás. A számbevitel tizedesvesszőt és pontot is elfogad, hibás bevitelnél nem talál ki értéket.
- PWA: telepíthető, offline is megnyílik. Frissítés csak a gombnyomásodra történik, aktív edzés alatt nem jelenik meg a frissítési értesítés.
- Biztonság: ha titkos kulcs kerül a frontendbe, a build hibát jelez. Titokkereső fut a forráson és a kész bundle-ön is.
- Előkészítve, de nem futtatva: CI-workflow, opcionális pre-push hook és `vercel.json`.

## 5. Változott fájlok
Új: `src/**` (app, features, ui, config, lib, sw.ts), `index.html`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `components.json`, `public/**`, `.github/workflows/ci.yml`, `.githooks/pre-push`, `vercel.json`, valamint a `scripts/scan-secrets.mjs`, `generate-icons.mjs`, `visual-check.mjs` és `update-ticket.mjs` szkriptek. Képernyőképek: `docs/brand/`, `docs/phase-01/screens/`.
Módosított: README, CLAUDE.md, DECISION_LOG, SETUP_GUIDE_HU, tracking, package.json és package-lock.

## 6. Előkészített migrációk
Nincs (2. fázis).

## 7. Tényleges tesztek (2026. 12. 21., tiszta `npm ci` után)
- typecheck: OK · lint: OK, 0 figyelmeztetés
- verify: titokkeresés tiszta (37 fájl), tracking rendben, Vitest 8 fájl, **74/74 sikeres**
- build: OK, bundle-titokkeresés tiszta
- `visual-check` (headless Chrome, iPhone 16 Plus 430×932 és 1440×900, sötét és világos téma, 7 útvonal): minden ellenőrzés sikeres
  - vízszintes görgetés: egyik nézetben sincs
  - 5 menüpont mindenhol
  - érintési célok mobilon legalább 44 px
  - betűtípus betöltve, konzolhiba nincs
  - csökkentett mozgás működik
  - PWA: a Chrome szerint telepíthető, a service worker vezérli az oldalt, a cache-előtag helyes, az offline mélylink megnyílik
- Az ellenőrzés közben három hibát találtam és javítottam:
  - a szegmensgombok 40 px magasak voltak 44 helyett;
  - világos témában rossz volt a logók és a kiemelés kontrasztja;
  - mobilon levágódtak az akcentusszínek feliratai.

## 8. Korlátok és kockázatok
- A TypeScript 6.0.3-ra rögzítve, mert a lint-eszköz a 7-est még nem támogatja.
- A fő JS-csomag 146 kB gzip-pel. Útvonalankénti betöltéssel a 10. fázisban csökkentem.
- A telepíthetőséget localhoston ellenőriztem; valódi HTTPS-domainen és iPhone-on nem.

## 9. Teendők tőled
- **Logóválasztás (nem blokkoló):** a három koncepció a Beállításokban és a `docs/brand/logo-concepts-preview.png` képen látható. Írd meg, melyik legyen; addig ideiglenes ikon marad.
- **B-01 (OTP e-mail):** a 2. fázisban megírom a kódos belépést. Éles használatához a meglévő projektet kell megtartanod, vagy saját SMTP kell.

## 10. Archívum
`Iron_Log_Pro_Phase_01.zip`

## 11. Következő fázis
Phase 02 – Auth, adatbázis és offline szinkron.
