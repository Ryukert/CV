// Genera los PDF «con diseño» (public/assets/cv-es-diseno.pdf y cv-en-design.pdf) desde datos/*.json
// con Chrome, y guarda su huella en public/assets/cv-diseno.json. tests/humo.ts falla si quedaron
// atrasados respecto a los datos.
//
//   cd tests/navegador && npm ci      (una vez: instala puppeteer-core)
//   npm run pdf:diseno
//
// El HTML sale de lib/pdf-diseno.ts; aquí solo se incrustan el logotipo y la fuente del sitio.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITIO_PUBLICO, type Lang } from '../lib/cv-core.ts';
import { compartido, cvData } from '../lib/datos-node.ts';
import { htmlDiseno, huellaDiseno } from '../lib/pdf-diseno.ts';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(RAIZ, 'tests', 'navegador', 'package.json'));
const puppeteer = require('puppeteer-core');
const sitio = (process.env.SITE_URL ?? '').replace(/\/+$/, '') || SITIO_PUBLICO;

const navegador = [process.env.NAVEGADOR, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
  .find((p) => p && existsSync(p));
if (!navegador) { console.error('No encontré Chrome ni Edge (variable NAVEGADOR)'); process.exit(1); }

const datos = (f: string, tipo: string) => `data:${tipo};base64,${readFileSync(path.join(RAIZ, f)).toString('base64')}`;
const recursos: Record<string, string> = {
  '{{LOGO}}': datos('img/logo-pdf.jpg', 'image/jpeg'),
  '{{FUENTE_400}}': datos('public/assets/fonts/ibm-plex-sans-400.woff2', 'font/woff2'),
  '{{FUENTE_600}}': datos('public/assets/fonts/ibm-plex-sans-600.woff2', 'font/woff2'),
  '{{FUENTE_700}}': datos('public/assets/fonts/ibm-plex-sans-700.woff2', 'font/woff2'),
};

const salidas: Record<Lang, string> = { es: 'cv-es-diseno.pdf', en: 'cv-en-design.pdf' };
const huellas: Record<string, string> = {};
const nav = await puppeteer.launch({ executablePath: navegador, headless: true, args: process.env.CI ? ['--no-sandbox'] : [] });
for (const lang of ['es', 'en'] as Lang[]) {
  const d = cvData(lang);
  let html = htmlDiseno(d, sitio);
  for (const [k, v] of Object.entries(recursos)) html = html.split(k).join(v);
  const p = await nav.newPage();
  await p.setContent(html, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  const destino = path.join(RAIZ, 'public', 'assets', salidas[lang]);
  await p.pdf({ path: destino, format: 'letter', printBackground: true, preferCSSPageSize: true });
  await p.close();
  huellas[lang] = huellaDiseno(d, sitio);
  console.log(`public/assets/${salidas[lang]} (${Math.round(statSync(destino).size / 1024)} KB)`);
}
await nav.close();
writeFileSync(path.join(RAIZ, 'public', 'assets', 'cv-diseno.json'), JSON.stringify(
  { generado_con: 'npm run pdf:diseno', cv_updated: compartido.updated, sitio, huellas }, null, 4) + '\n');
console.log('Huella: public/assets/cv-diseno.json');
