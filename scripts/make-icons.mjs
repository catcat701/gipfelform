// Rendert scripts/icon.svg in die PNG-Größen für Homebildschirm und Manifest.
// Nutzt das vorinstallierte Chromium über Playwright (keine Zusatzpakete).
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const svg = await readFile(new URL('./icon.svg', import.meta.url), 'utf8');
const out = new URL('../public/icons/', import.meta.url);
await mkdir(out, { recursive: true });
await mkdir(new URL('../resources/', import.meta.url), { recursive: true });
await writeFile(new URL('favicon.svg', out), svg);

const targets = [
  { file: 'apple-touch-icon.png', size: 180, pad: 0 },
  { file: 'icon-192.png', size: 192, pad: 0 },
  { file: 'icon-512.png', size: 512, pad: 0 },
  // Maskierbar: Motiv in der sicheren Zone (80 %), Rand mit Himmelsfarbe
  { file: 'icon-maskable-512.png', size: 512, pad: 0.1 },
  // App-Icon der iOS-App (Capacitor), nicht Teil der Webapp
  { file: '../../resources/icon-1024.png', size: 1024, pad: 0 },
];

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const t of targets) {
  const inner = Math.round(t.size * (1 - 2 * t.pad));
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#0d2443;display:grid;place-items:center;width:${t.size}px;height:${t.size}px">
    <div style="width:${inner}px;height:${inner}px">${svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `)}</div></body></html>`);
  await page.screenshot({ path: new URL(t.file, out).pathname, omitBackground: false });
  console.log('✓', t.file);
}
await browser.close();
