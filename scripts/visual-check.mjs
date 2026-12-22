#!/usr/bin/env node
/* global document, window, getComputedStyle, caches, location, HTMLInputElement */
// Headless-Chrome functional check of the production build (manual verification aid, D-14).
// Starts `vite preview`, visits every route on an iPhone 16 Plus viewport and a desktop viewport in
// dark and light themes, checks layout invariants, PWA offline shell and reduced motion, and writes
// screenshots plus a JSON report to .visual/.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const PORT = 4179;
const BASE = `http://localhost:${PORT}`;
const CHROME = process.env.CHROME_PATH ?? '/usr/bin/google-chrome';
const OUT = '.visual';
const ROUTES = (process.env.VISUAL_ROUTES ?? '/,/edzes,/edzesterv,/fejlodes,/tovabbiak,/tovabbiak/beallitasok,/tovabbiak/adatkezeles,/tovabbiak/gyakorlatok,/tovabbiak/gyakorlatok/bulgarian_split_squat,/tovabbiak/gyakorlatok/uj,/tovabbiak/felszereles,/kereses,/edzesterv/profil,/edzesterv/ciklusok,/edzesterv/modszertan,/edzesterv/generalas,/fejlodes/gyakorlatok,/fejlodes/rekordok,/fejlodes/izmok,/fejlodes/jelentesek,/fejlodes/export,/fejlodes/test,/fejlodes/fotok,/fejlodes/osszegzes,/edzesterv/kihagyasok,/tovabbiak/taplalkozas,/tovabbiak/iron-coach,/tovabbiak/tudastar,/tovabbiak/tudastar/rir,/ertesitesek,/tovabbiak/beallitasok').split(',');
const VIEWPORTS = [
  { name: 'iphone16plus', width: 430, height: 932, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  { name: 'desktop', width: 1440, height: 900, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
];
const THEMES = ['dark', 'light'];
const SCREENSHOT_ROUTES = new Set((process.env.VISUAL_SHOTS ?? '/,/tovabbiak/gyakorlatok,/tovabbiak/gyakorlatok/bulgarian_split_squat,/tovabbiak/felszereles').split(','));

if (!existsSync('dist/index.html')) {
  console.error('visual-check: run `npm run build` first.');
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] });
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('preview server did not start')), 30000);
  server.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) { clearTimeout(t); resolve(); } });
  server.on('exit', (c) => reject(new Error(`preview exited ${c}`)));
});

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const results = [];
const fail = (check, detail) => results.push({ ok: false, check, detail });
const pass = (check, detail = '') => results.push({ ok: true, check, detail });

try {
  for (const vp of VIEWPORTS) {
    for (const theme of THEMES) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      await page.setViewport(vp);
      await page.evaluateOnNewDocument((t) => {
        localStorage.setItem('ilp.prefs.v1', JSON.stringify({ version: 1, theme: t, accent: 'lime', motion: 'system', logoConcept: null }));
      }, theme);
      for (const route of ROUTES) {
        const tag = `${vp.name}/${theme}${route}`;
        await page.goto(BASE + route, { waitUntil: 'networkidle0' });
        await page.evaluate(() => document.fonts.ready);
        const m = await page.evaluate(() => {
          const nav = [...document.querySelectorAll('nav[aria-label="Fő navigáció"]')].find((n) => n.getBoundingClientRect().width > 0);
          const targets = [...document.querySelectorAll('nav a, main button, main a')].filter((el) => el.getBoundingClientRect().width > 0)
            .map((el) => ({ text: el.textContent?.trim().slice(0, 30), h: Math.round(el.getBoundingClientRect().height) }));
          return {
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            h1: document.querySelector('h1')?.textContent ?? null,
            theme: document.documentElement.dataset.theme,
            navLinks: nav ? nav.querySelectorAll('a').length : 0,
            smallTargets: targets.filter((t) => t.h < 44),
            fontFamily: getComputedStyle(document.body).fontFamily,
            fontLoaded: document.fonts.check('16px "Archivo Variable"'),
            // iOS zooms into inputs below 16 px (ILP-10-05).
            smallInputs: [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), select, textarea')]
              .filter((el) => el.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(el).fontSize) < 16).map((el) => el.getAttribute('aria-label') || el.id || el.tagName),
          };
        });
        if (m.overflow > 0) fail('no-horizontal-overflow', `${tag}: ${m.overflow}px`); else pass('no-horizontal-overflow', tag);
        if (!m.h1) fail('heading', tag); else pass('heading', `${tag}: ${m.h1}`);
        if (m.theme !== theme) fail('theme-applied', `${tag}: ${m.theme}`); else pass('theme-applied', tag);
        if (m.navLinks !== 5) fail('primary-nav-5', `${tag}: ${m.navLinks}`); else pass('primary-nav-5', tag);
        if (vp.isMobile && m.smallTargets.length) fail('touch-targets-44px', `${tag}: ${JSON.stringify(m.smallTargets)}`); else if (vp.isMobile) pass('touch-targets-44px', tag);
        if (!m.fontLoaded) fail('font-loaded', tag); else pass('font-loaded', tag);
        if (m.smallInputs.length) fail('input-font-16px', `${tag}: ${m.smallInputs.join(', ')}`); else pass('input-font-16px', tag);
        // Keyboard focus is visible: Tab to the first focusable control and read its outline.
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        const focus = await page.evaluate(() => { const el = document.activeElement; if (!el || el === document.body) return null; const cs = getComputedStyle(el); return { tag: el.tagName, outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2 }; });
        if (!focus || !focus.outline) fail('focus-visible', `${tag}: ${JSON.stringify(focus)}`); else pass('focus-visible', `${tag}: ${focus.tag}`);
        if (SCREENSHOT_ROUTES.has(route)) {
          const name = `${vp.name}-${theme}${route === '/' ? '-home' : route.replaceAll('/', '-')}.png`;
          await page.screenshot({ path: `${OUT}/${name}`, fullPage: true });
        }
      }
      // Flow: create a plan from the template and check the editor page too.
      {
        const tag = `${vp.name}/${theme}/edzesterv/:id`;
        await page.goto(BASE + '/edzesterv', { waitUntil: 'networkidle0' });
        const [btn] = await page.$$('xpath/.//button[contains(., "Upper/Lower sablonból")]');
        if (!btn) fail('plan-editor', `${tag}: template button missing`);
        else {
          await btn.click();
          await page.waitForFunction(() => /\/edzesterv\/[0-9a-f-]{36}$/.test(location.pathname), { timeout: 10000 });
          await page.waitForSelector('h1');
          const m = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - window.innerWidth, h1: document.querySelector('h1')?.textContent }));
          if (m.overflow > 0) fail('no-horizontal-overflow', `${tag}: ${m.overflow}px`); else pass('no-horizontal-overflow', tag);
          if (m.h1 !== 'Upper/Lower') fail('plan-editor', `${tag}: ${m.h1}`); else pass('plan-editor', tag);
          await page.screenshot({ path: `${OUT}/${vp.name}-${theme}-plan-editor.png`, fullPage: false });
        }
      }
      // Flow: activate the plan, one-tap start, tick a set, rest bar visible, then discard the draft.
      {
        const tag = `${vp.name}/${theme}/edzes-aktiv`;
        const clickText = async (text) => {
          const [b] = await page.$$(`xpath/.//button[normalize-space(.)="${text}"]`);
          if (!b) throw new Error(`button missing: ${text}`);
          await b.click();
        };
        try {
          await clickText('Aktiválás');
          await page.waitForFunction(() => document.body.textContent.includes('Aktív terv'), { timeout: 10000 });
          await page.goto(BASE + '/edzes', { waitUntil: 'networkidle0' });
          await clickText('Edzés indítása');
          await page.waitForSelector('[aria-label="1. sorozat kész"]', { timeout: 10000 });
          const inputs = await page.$$('li[aria-label="1. sorozat"] input');
          if (inputs.length >= 2) { await inputs[0].click({ clickCount: 3 }); await inputs[0].type('60'); await inputs[1].type('8'); }
          await page.click('[aria-label="1. sorozat kész"]');
          await page.waitForSelector('[role="timer"]', { timeout: 5000 });
          const m = await page.evaluate(() => {
            const bar = document.querySelector('[role="timer"]').getBoundingClientRect();
            const small = [...document.querySelectorAll('main button, [role=timer] button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.height < 44 || r.width < 44); }).map((b) => b.textContent || b.getAttribute('aria-label'));
            return { overflow: document.documentElement.scrollWidth - window.innerWidth, barVisible: bar.bottom <= window.innerHeight && bar.height > 0 && bar.height < 90, small, imgs: document.querySelectorAll('main section img').length };
          });
          if (m.overflow > 0) fail('no-horizontal-overflow', `${tag}: ${m.overflow}px`); else pass('no-horizontal-overflow', tag);
          if (!m.barVisible) fail('rest-bar-one-line', tag); else pass('rest-bar-one-line', tag);
          if (m.small.length) fail('touch-target-44', `${tag}: ${m.small.join(', ')}`); else pass('touch-target-44', tag);
          if (m.imgs) fail('no-log-images', tag); else pass('no-log-images', tag);
          await page.screenshot({ path: `${OUT}/${vp.name}-${theme}-workout-active.png`, fullPage: false });
          // Finish (partial) so the statistics pages have real data to render.
          await clickText('Befejezés');
          await page.waitForSelector('[role="dialog"]');
          await clickText('Mentés részlegesként');
          await page.waitForFunction(() => document.body.textContent.includes('Összefoglaló'), { timeout: 10000 });
          pass('workout-flow', tag);
          for (const [route, shot] of [['/fejlodes', 'progress'], ['/fejlodes/gyakorlatok', 'progress-exercises'], ['/fejlodes/izmok', 'progress-muscles']]) {
            await page.goto(BASE + route, { waitUntil: 'networkidle0' });
            await page.waitForSelector('h1');
            const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            if (o > 0) fail('no-horizontal-overflow', `${vp.name}/${theme}${route}+data: ${o}px`); else pass('no-horizontal-overflow', `${vp.name}/${theme}${route}+data`);
            await page.screenshot({ path: `${OUT}/${vp.name}-${theme}-${shot}.png`, fullPage: true });
          }
        } catch (e) {
          fail('workout-flow', `${tag}: ${e.message}`);
        }
      }
      // Flow: real photo upload in the browser (decode, resize ≤ 1600 px, re-encode), two dates, compare.
      {
        const tag = `${vp.name}/${theme}/fotok`;
        try {
          await page.goto(BASE + '/fejlodes/fotok', { waitUntil: 'networkidle0' });
          for (const d of ['2026-12-01', '2026-12-15']) {
            await page.$eval('input[type="date"]', (el, v) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }, d);
            const input = await page.$('input[type="file"]');
            await input.uploadFile(new URL('./fixtures/photo.jpg', import.meta.url).pathname);
            await page.waitForFunction(() => /Fotó mentve \(\d+ kB, \d+×\d+\)/.test(document.body.textContent), { timeout: 15000 });
          }
          await page.waitForFunction(() => [...document.querySelectorAll('main img')].filter((i) => i.complete && i.naturalWidth > 0).length >= 2, { timeout: 10000 }).catch(() => undefined);
          const info = await page.evaluate(() => ({ text: [...document.querySelectorAll('[role=status]')].map((e) => e.textContent).join(' '), imgs: [...document.querySelectorAll('main img')].filter((i) => i.complete && i.naturalWidth > 0).length, overflow: document.documentElement.scrollWidth - window.innerWidth }));
          const m = /(\d+)×(\d+)/.exec(info.text);
          if (!m || Math.max(Number(m[1]), Number(m[2])) > 1600) fail('photo-optimised', `${tag}: ${info.text}`); else pass('photo-optimised', `${tag}: ${m[0]}`);
          if (info.imgs < 2) fail('photo-compare', `${tag}: ${info.imgs} images`); else pass('photo-compare', `${tag}: ${info.imgs} images`);
          if (info.overflow > 0) fail('no-horizontal-overflow', `${tag}: ${info.overflow}px`); else pass('no-horizontal-overflow', tag);
          await page.screenshot({ path: `${OUT}/${vp.name}-${theme}-photos.png`, fullPage: true });
        } catch (e) {
          fail('photo-flow', `${tag}: ${e.message}`);
        }
      }
      if (errors.length) fail('no-console-errors', `${vp.name}/${theme}: ${errors.join(' | ')}`); else pass('no-console-errors', `${vp.name}/${theme}`);
      await page.close();
    }
  }

  // Reduced motion: transitions collapse when the OS asks for less motion (data-motion=system).
  {
    const page = await browser.newPage();
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.goto(BASE + '/tovabbiak/beallitasok', { waitUntil: 'networkidle0' });
    const dur = await page.evaluate(() => getComputedStyle(document.querySelector('main button')).transitionDuration);
    if (parseFloat(dur) > 0.001) fail('reduced-motion', dur); else pass('reduced-motion', dur);
    await page.close();
  }

  // PWA: manifest, service worker control, offline app shell.
  {
    const page = await browser.newPage();
    await page.goto(BASE + '/', { waitUntil: 'networkidle0' });
    const manifestHref = await page.evaluate(() => document.querySelector('link[rel="manifest"]')?.getAttribute('href') ?? null);
    if (!manifestHref) fail('manifest-linked', 'missing'); else pass('manifest-linked', manifestHref);
    const manifest = await page.evaluate(async (h) => (h ? (await fetch(h)).json() : null), manifestHref);
    if (manifest?.lang === 'hu' && manifest?.display === 'standalone' && manifest.icons?.some((i) => i.sizes === '512x512')) pass('manifest-valid', manifest.name);
    else fail('manifest-valid', JSON.stringify(manifest));
    await page.evaluate(() => navigator.serviceWorker.ready);
    const cdp = await page.createCDPSession();
    const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
    if (installabilityErrors.length) fail('installable', JSON.stringify(installabilityErrors)); else pass('installable', 'Chrome reports no installability errors (localhost is a secure context)');
    await page.reload({ waitUntil: 'networkidle0' });
    const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
    if (!controlled) fail('sw-controls-page', 'not controlled'); else pass('sw-controls-page');
    const cacheNames = await page.evaluate(() => caches.keys());
    if (cacheNames.length && cacheNames.every((n) => n.startsWith('ilp-pro'))) pass('cache-prefix', cacheNames.join(', ')); else fail('cache-prefix', cacheNames.join(', '));
    await page.setOfflineMode(true);
    await page.goto(BASE + '/fejlodes', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('h1', { timeout: 5000 }).catch(() => null);
    const offlineH1 = await page.evaluate(() => document.querySelector('h1')?.textContent ?? null);
    if (offlineH1) pass('offline-shell', `deep link /fejlodes offline: ${offlineH1}`); else fail('offline-shell', 'no heading offline');
    await page.screenshot({ path: `${OUT}/offline-desktop.png` });
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}

const failed = results.filter((r) => !r.ok);
const summary = Object.entries(results.reduce((acc, r) => { acc[r.check] ??= { pass: 0, fail: 0 }; acc[r.check][r.ok ? 'pass' : 'fail']++; return acc; }, {}));
writeFileSync(`${OUT}/report.json`, JSON.stringify({ at: new Date().toISOString(), results }, null, 2));
for (const [check, c] of summary) console.log(`${c.fail ? 'FAIL' : 'ok  '} ${check}: ${c.pass} passed, ${c.fail} failed`);
for (const f of failed) console.log(`  ✗ ${f.check}: ${f.detail}`);
process.exit(failed.length ? 1 : 0);
