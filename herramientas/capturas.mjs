// Toma capturas de los proyectos que tienen sitio publicado y las guarda en
// public/assets/proyectos/<clave>.webp (720×450), para las tarjetas de Proyectos.
//
//   cd tests/navegador && npm ci     (una vez: instala puppeteer-core)
//   node herramientas/capturas.mjs            # todas
//   node herramientas/capturas.mjs mortero    # solo una
//
// Qué proyectos y de qué dirección: el campo "demo" (o "url" si es un sitio, no GitHub) de
// datos/compartido.json, solo en los proyectos con "captura": true. Convierte a WebP con
// Python + Pillow (pip install pillow).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(RAIZ, 'tests', 'navegador', 'package.json'));
const puppeteer = require('puppeteer-core');

const navegador = [process.env.NAVEGADOR, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
  .find((p) => p && existsSync(p));
if (!navegador) { console.error('No encontré Chrome ni Edge (variable NAVEGADOR)'); process.exit(1); }

const c = JSON.parse(readFileSync(path.join(RAIZ, 'datos', 'compartido.json'), 'utf8'));
const solo = process.argv.slice(2);
const proyectos = c.projects.filter((p) => p.captura && (!solo.length || solo.includes(p.key)));
const destino = path.join(RAIZ, 'public', 'assets', 'proyectos');
mkdirSync(destino, { recursive: true });

const nav = await puppeteer.launch({ executablePath: navegador, headless: true, args: process.env.CI ? ['--no-sandbox'] : [] });
for (const p of proyectos) {
  const direccion = p.demo || p.url;
  if (!direccion || direccion.includes('github.com')) { console.log(`${p.key}: sin sitio publicado, se omite`); continue; }
  const pagina = await nav.newPage();
  await pagina.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await pagina.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
  try {
    await pagina.goto(direccion, { waitUntil: 'networkidle2', timeout: 45000 });
  } catch (e) {
    console.log(`${p.key}: la página tardó (${e.message.split('\n')[0]}); se captura como esté`);
  }
  await new Promise((r) => setTimeout(r, 2500));          // mapas y gráficas terminan de dibujar
  const png = path.join(destino, `${p.key}.png`);
  await pagina.screenshot({ path: png, clip: { x: 0, y: 0, width: 1280, height: 800 } });
  await pagina.close();
  const webp = path.join(destino, `${p.key}.webp`);
  execFileSync(process.env.PYTHON || 'python', ['-c',
    'import sys; from PIL import Image; im=Image.open(sys.argv[1]).convert("RGB").resize((720,450), Image.LANCZOS); im.save(sys.argv[2], "WEBP", quality=72, method=6)',
    png, webp]);
  rmSync(png);
  console.log(`${p.key}: ${direccion} -> public/assets/proyectos/${p.key}.webp (${Math.round(statSync(webp).size / 1024)} KB)`);
}
await nav.close();
