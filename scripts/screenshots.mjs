// Screenshots der Vorschau in iPhone-14-Größe (390 × 844 pt), hell und dunkel.
// Aufruf: npm run build && npx vite preview --port 4173 & npm run screenshots
// Optionen: --out <ordner> --scale <1|2> --tall (ganze Seite statt erstem Bildschirm)
import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const { values: args } = parseArgs({
  options: {
    out: { type: 'string', default: 'screenshots' },
    scale: { type: 'string', default: '2' },
    base: { type: 'string', default: 'http://localhost:4173/gipfelform/' },
    tall: { type: 'boolean', default: false },
    only: { type: 'string' },
  },
});

// SF Pro gibt es nur auf Apple-Geräten. Für Screenshots am Rechner nehmen wir
// Inter als ähnliche Ersatzschrift – auf dem iPhone läuft die echte Systemschrift.
const font = async (weight) =>
  (await readFile(new URL(`../node_modules/@fontsource/inter/files/inter-latin-${weight}-normal.woff2`, import.meta.url))).toString('base64');
const fontCss = `
  ${(await Promise.all([400, 500, 600, 700].map(async (w) => `@font-face{font-family:'GF Preview';font-weight:${w};src:url(data:font/woff2;base64,${await font(w)}) format('woff2');}`))).join('\n')}
  :root{--ion-font-family:'GF Preview',sans-serif!important;--gf-font:'GF Preview',sans-serif!important;--gf-font-rounded:'GF Preview',sans-serif!important;}
  html,body{font-family:'GF Preview',sans-serif!important}`;

const shots = [
  { name: 'heute', hash: '#vorschau/heute' },
  { name: 'ernaehrung', hash: '#vorschau/ernaehrung' },
  { name: 'training', hash: '#vorschau/training' },
  { name: 'training-tag', hash: '#vorschau/training', action: async (p) => p.locator('ion-item', { hasText: 'Kniebeuge · Hüfte' }).first().click() },
  { name: 'ski', hash: '#vorschau/ski' },
  { name: 'ski-tag', hash: '#vorschau/ski', wait: 4500, action: async (p) => p.locator('ion-item', { hasText: 'Fellhorn/Kanzelwand' }).first().click() },
  {
    name: 'ski-wiedergabe',
    hash: '#vorschau/ski',
    wait: 5000,
    action: async (p) => {
      await p.locator('ion-item', { hasText: 'Fellhorn/Kanzelwand' }).first().click();
      await p.waitForTimeout(4000);
      await p.getByRole('button', { name: 'Wiedergabe' }).click();
      await p.waitForTimeout(3000);
      await p.locator('.gf-replay-range').fill(String(Number(await p.locator('.gf-replay-range').getAttribute('min')) + 3 * 3600_000));
    },
  },
  {
    name: 'ski-live',
    hash: '#vorschau/ski',
    action: async (p) => {
      await p.getByRole('button', { name: 'Aufzeichnung starten' }).click();
      await p.waitForTimeout(1200);
      // Abfahrt auf einer echten Piste simulieren (nur Vorschau)
      await p.evaluate(async () => {
        const data = await (await fetch('data/ski/oberstdorf.json')).json();
        const lift = data.lifts.find((l) => l.name === 'Kanzelwandbahn');
        const piste = data.pistes.find((x) => x.name === 'Walsergund-Piste') ?? data.pistes[0];
        const pts = [];
        let t = Date.now() + 1000;
        const along = (coords, n, speed) => {
          for (let i = 0; i < n; i++) {
            const f = i / n;
            const k = Math.min(coords.length - 2, Math.floor(f * (coords.length - 1)));
            const r = f * (coords.length - 1) - k;
            const [a, b] = [coords[k], coords[k + 1]];
            pts.push({ t, lat: a[1] + (b[1] - a[1]) * r, lon: a[0] + (b[0] - a[0]) * r, acc: 5, speed });
            t += 1000;
          }
        };
        along(lift.coords, 420, 4.4);
        along(piste.coords, 240, 13.5);
        window.__gfLiveFeed(pts);
      });
    },
  },
  { name: 'ski-saison', hash: '#vorschau/ski', wait: 4500, action: async (p) => p.locator('ion-item', { hasText: 'Rekorde, Heatmap' }).click() },
  { name: 'statistik', hash: '#vorschau/ernaehrung', wait: 3000, action: async (p) => p.getByRole('button', { name: 'Statistik' }).click() },
  { name: 'einstellungen', hash: '#vorschau/heute', action: async (p) => p.getByRole('button', { name: 'Profil und Einstellungen' }).first().click() },
  { name: 'einrichtung', hash: '#vorschau-leer/heute' },
  { name: 'einrichtung-ziele', hash: '#vorschau-leer/heute', action: async (p) => {
      await p.getByRole('button', { name: 'Los geht’s' }).click();
      const inputs = p.locator('ion-modal ion-input input');
      await inputs.nth(0).fill('24');
      await inputs.nth(1).fill('178');
      await inputs.nth(2).fill('72');
      await p.getByRole('button', { name: 'Weiter' }).click();
      await p.waitForTimeout(300);
      await p.getByRole('button', { name: 'Weiter' }).click();
    } },
];

await mkdir(args.out, { recursive: true });
// WebGL für die Karte (Software-Rendering in Headless-Chromium)
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const scheme of ['light', 'dark']) {
  for (const s of shots.filter((x) => !args.only || args.only.split(',').includes(x.name))) {
    const context = await browser.newContext({
      viewport: { width: 390, height: args.tall ? 2200 : 844 },
      deviceScaleFactor: Number(args.scale),
      isMobile: true,
      hasTouch: true,
      colorScheme: scheme,
      locale: 'de-DE',
      timezoneId: 'Europe/Berlin',
      permissions: ['geolocation'],
      geolocation: { latitude: 47.3558, longitude: 10.1849, accuracy: 5 },
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(args.base + s.hash);
    await page.addStyleTag({ content: fontCss });
    await page.waitForTimeout(1200);
    if (s.action) {
      await s.action(page);
      await page.waitForTimeout(s.wait ?? 900);
    }
    const file = `${args.out}/${s.name}-${scheme}.png`;
    await page.screenshot({ path: file });
    console.log(errors.length ? `⚠ ${file}: ${errors.join(' | ')}` : `✓ ${file}`);
    await context.close();
  }
}
await browser.close();
