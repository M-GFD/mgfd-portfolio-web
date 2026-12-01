// Captura las webs de Vertic y FEG en notebook, tablet y celular con el Chrome instalado
// (puppeteer-core + emulación de dispositivo a 2x), cierra banners/pop-ups y guarda WebP en
// public/images/mockups/<proyecto>/<device>-01.webp.
// Cada captura cubre varias pantallas de la página (no solo la primera vista): dentro del equipo 3D
// se ve una ventana del alto de la pantalla que baja con el scroll. El alto final se limita a
// MAX_TEXTURE px, el tamaño de textura que soportan todas las GPUs móviles con WebGL2.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';

const CHROME =
  process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const SITES = [
  { project: 'vertic', url: 'https://vertictechnology.com/' },
  { project: 'feg', url: 'https://feg.ar/' },
];

// screens: cuántas vistas de alto se capturan desde arriba.
const DEVICES = [
  { device: 'laptop', width: 1440, height: 900, isMobile: false, hasTouch: false, screens: 3.2 },
  { device: 'tablet', width: 834, height: 1194, isMobile: true, hasTouch: true, screens: 2.5 },
  { device: 'phone', width: 390, height: 844, isMobile: true, hasTouch: true, screens: 2.5 },
];
const MAX_TEXTURE = 4096;

// UA de Android: evita avisos específicos de iOS (p. ej. "agregar a inicio").
const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0 Mobile Safari/537.36';
const TABLET_UA =
  'Mozilla/5.0 (Linux; Android 15; Pixel Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0 Safari/537.36';

/** Textos de botones que cierran banners de cookies, avisos y modales. */
const DISMISS = [
  'rechazar todas',
  'rechazar',
  'solo necesarias',
  'entendido',
  'cerrar',
  'aceptar',
  'ok',
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Captura `height` px desde arriba tomando una vista por vez mientras se scrollea y las une: así las
 * secciones con animaciones atadas al scroll aparecen como las ve un visitante. Tras la primera
 * vista se ocultan los elementos fijos (header, botón de WhatsApp) para que no se repitan.
 */
async function captureScrolled(page, d, height) {
  const tiles = [];
  for (let y = 0; y < height; y += d.height) {
    const top = Math.min(y, height - d.height);
    await page.evaluate((t) => window.scrollTo(0, t), top);
    await sleep(900);
    if (y > 0) {
      await page.evaluate((vh) => {
        for (const el of document.querySelectorAll('body *')) {
          const cs = getComputedStyle(el);
          const pinned = cs.position === 'fixed' || (cs.position === 'sticky' && el.getBoundingClientRect().height < vh * 0.2);
          if (pinned) el.style.setProperty('visibility', 'hidden', 'important');
        }
      }, d.height);
      await sleep(150);
    }
    const shot = await page.screenshot({ type: 'png' });
    // La última vista se alinea al final: solo aporta lo que falta.
    const skip = y - top;
    tiles.push({
      input: await sharp(shot)
        .extract({ left: 0, top: skip * 2, width: d.width * 2, height: (d.height - skip) * 2 })
        .toBuffer(),
      top: y * 2,
      left: 0,
    });
  }
  return sharp({
    create: { width: d.width * 2, height: height * 2, channels: 3, background: '#ffffff' },
  })
    .composite(tiles)
    .png()
    .toBuffer();
}

/** Recorre la página hasta el final para disparar lazy-load y animaciones de entrada, y vuelve arriba. */
async function revealPage(page, viewportH) {
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < total; y += viewportH * 0.6) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await sleep(350);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(1200);
}

async function dismissOverlays(page) {
  for (let pass = 0; pass < 3; pass++) {
    const clicked = await page.evaluate((labels) => {
      const els = [...document.querySelectorAll('button, [role="button"], a')];
      for (const label of labels) {
        const el = els.find((e) => {
          const r = e.getBoundingClientRect();
          return (
            r.width > 0 &&
            r.height > 0 &&
            e.textContent?.trim().toLowerCase() === label
          );
        });
        if (el) {
          el.click();
          return label;
        }
      }
      return null;
    }, DISMISS);
    if (!clicked) break;
    await sleep(700);
  }
}

const only = process.argv[2]; // opcional: "vertic" | "feg"
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--hide-scrollbars', '--mute-audio', '--no-first-run'],
});

try {
  for (const site of SITES) {
    if (only && site.project !== only) continue;
    const outDir = join('public/images/mockups', site.project);
    mkdirSync(outDir, { recursive: true });

    for (const d of DEVICES) {
      const page = await browser.newPage();
      if (d.device !== 'laptop') {
        await page.setUserAgent(d.device === 'phone' ? MOBILE_UA : TABLET_UA);
      }
      await page.setViewport({
        width: d.width,
        height: d.height,
        deviceScaleFactor: 2,
        isMobile: d.isMobile,
        hasTouch: d.hasTouch,
      });
      await page.goto(site.url, { waitUntil: 'networkidle2', timeout: 60_000 });
      await sleep(1500);
      await dismissOverlays(page);
      // Deja terminar animaciones de entrada / reveal.
      await sleep(2500);
      await revealPage(page, d.height);
      await dismissOverlays(page);
      const pageH = await page.evaluate(() => document.documentElement.scrollHeight);
      const clipH = Math.min(pageH, Math.round(d.height * d.screens));
      const png = await captureScrolled(page, d, clipH);
      const out = join(outDir, `${d.device}-01.webp`);
      const meta = await sharp(png)
        .resize({ height: Math.min(MAX_TEXTURE, clipH * 2), withoutEnlargement: true })
        .webp({ quality: 85 })
        .toFile(out);
      console.log(`${out}  ${meta.width}x${meta.height}  ${Math.round(meta.size / 1024)} KB`);
      await page.close();
    }
  }
} finally {
  await browser.close();
}
