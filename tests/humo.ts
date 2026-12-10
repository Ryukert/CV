// Pruebas de humo del CV: levanta la versión compilada (next start) y revisa cada ruta
// como la vería un navegador.
//
//   npm run build && npm test
//
// Sale con código 1 si alguna prueba falla.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import { SITIO_PUBLICO, siteUrl } from '../lib/cv-core.ts';
import { compartido, cvData, perfiles } from '../lib/datos-node.ts';
import { clasificar, enlacesDelCv, revisar } from '../herramientas/enlaces.ts';
import { cvRendercv, huella, huellaPerfil, perfilar, rcvMd } from '../lib/rendercv-core.ts';
import { huellaDiseno } from '../lib/pdf-diseno.ts';
import { elegirSismo, leerConfigSupabase } from '../lib/sismo.ts';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const paquete: { version: string } = JSON.parse(readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
const PUERTO = Number(process.env.PUERTO || 8098);
const BASE = `http://127.0.0.1:${PUERTO}`;

if (!existsSync(path.join(RAIZ, '.next', 'BUILD_ID'))) {
  console.error('Falta compilar: npm run build');
  process.exit(1);
}
// Receptor P-Alert falso (mismas rutas públicas que el de la Raspberry) para probar /api/senal sin
// depender de que la Raspberry esté encendida: 1000 muestras a 100 Hz, en g, con una onda de 2.5 Hz.
const RECEPTOR_PUERTO = PUERTO + 1;
const receptorFalso = http.createServer((req, res) => {
  const u = new URL(req.url ?? '/', 'http://x');
  res.setHeader('Content-Type', 'application/json');
  if (u.pathname === '/publico/estado') {
    res.end(JSON.stringify({ sensores: [{ serie: '9999', estacion: 'PRUEBA1', nombre: 'Estación de prueba', red: 'UB', tasa: 100, activo: true, segundos_sin_datos: 0 }] }));
  } else if (u.pathname === '/publico/senal' && u.searchParams.get('serie') === '9999') {
    const t: number[] = [], x: number[] = [], y: number[] = [], z: number[] = [];
    for (let i = 0; i < 1000; i++) { t.push(1000 + i / 100); x.push(0.001 * Math.sin(2 * Math.PI * 2.5 * i / 100)); y.push(0.0005); z.push(0); }
    res.end(JSON.stringify({ serie: '9999', unidades: 'g', t, x, y, z }));
  } else { res.statusCode = 404; res.end('{}'); }
}).listen(RECEPTOR_PUERTO, '127.0.0.1');
process.on('exit', () => receptorFalso.close());

const srv = spawn(process.execPath, [path.join(RAIZ, 'node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', String(PUERTO), '-H', '127.0.0.1'],
  { cwd: RAIZ, stdio: 'ignore', env: { ...process.env, RECEPTOR_URL: `http://127.0.0.1:${RECEPTOR_PUERTO}`, SISMO: 'off', VERCEL_ENV: 'production', ANALITICA: 'on' } });
process.on('exit', () => srv.kill());
for (let i = 0; i < 100; i++) {
  const listo = await new Promise((r) => { const s = net.connect(PUERTO, '127.0.0.1', () => { s.end(); r(true); }).on('error', () => r(false)); });
  if (listo) break;
  await new Promise((r) => setTimeout(r, 100));
}

let total = 0;
let fallas = 0;
function ok(cond: boolean, texto: string) {
  total++;
  if (!cond) fallas++;
  console.log((cond ? '  ok    ' : '  FALLA ') + texto);
}

async function pedir(ruta: string, metodo = 'GET') {
  const r = await fetch(BASE + ruta, { method: metodo, redirect: 'manual' });
  return { status: r.status, h: r.headers, body: await r.text() };
}

const cspNonce = (csp: string) => /'nonce-([^']+)'/.exec(csp)?.[1] ?? '';

// ── Páginas del CV en los dos idiomas ──
for (const [ruta, lang] of [['/', 'es'], ['/en', 'en']] as const) {
  const r = await pedir(ruta);
  const d = cvData(lang);
  ok(r.status === 200 && (r.h.get('content-type') ?? '').startsWith('text/html'), `${ruta} responde 200 en HTML`);
  const csp = r.h.get('content-security-policy') ?? '';
  ok(/script-src 'self' 'nonce-[^']+'/.test(csp) && csp.includes("frame-ancestors 'none'") && csp.includes("style-src 'self'")
    && !csp.includes('unsafe-inline') && !csp.includes('unsafe-eval'), `${ruta} trae CSP estricta con nonce (sin unsafe-inline ni unsafe-eval)`);
  const otra = await pedir(ruta);
  ok(cspNonce(csp) !== '' && cspNonce(csp) !== cspNonce(otra.h.get('content-security-policy') ?? ''), `${ruta}: el nonce cambia en cada respuesta`);
  ok(r.h.get('x-frame-options') === 'DENY' && r.h.has('permissions-policy') && r.h.get('x-content-type-options') === 'nosniff', `${ruta} trae X-Frame-Options, Permissions-Policy y nosniff`);
  ok(!r.h.has('x-powered-by'), `${ruta} no anuncia con qué está hecho (sin X-Powered-By)`);
  ok(csp.includes("require-trusted-types-for 'script'") && /trusted-types [^;]*\bcv\b/.test(csp), `${ruta}: la CSP exige Trusted Types`);
  const pp = r.h.get('permissions-policy') ?? '';
  ok(pp.includes('browsing-topics=()') && !pp.includes('interest-cohort'), `${ruta}: Permissions-Policy con browsing-topics (sin interest-cohort, ya obsoleto)`);
  const telefono = compartido.profile.phone.replace(/\D/g, '').slice(-10);
  ok(!r.body.includes('tel:') && !r.body.replace(/\D/g, '').includes(telefono), `${ruta}: el teléfono no aparece en la página (solo en el PDF)`);
  ok(r.h.get('content-language') === lang, `${ruta} declara Content-Language: ${lang}`);

  // React escribe algunos atributos en camelCase (hrefLang, dateTime…). En HTML da igual,
  // pero los selectores de linkedom distinguen mayúsculas: se pasan a minúsculas.
  const html = r.body.replace(/ (hrefLang|dateTime|charSet|crossOrigin|noModule|fetchPriority)=/g, (m) => m.toLowerCase());
  const { document: doc } = parseHTML(html);
  const q = (s: string) => [...doc.querySelectorAll(s)] as Element[];
  ok(doc.documentElement.getAttribute('lang') === lang, `${ruta} declara lang="${lang}"`);
  ok(q('h1').length === 1, `${ruta} tiene un solo h1`);
  // Accesibilidad: los títulos no se saltan niveles (h2 → h4) y no hay bloques dentro de un <p>
  // (el navegador cierra el <p> antes, React ve otra página y la vuelve a pintar).
  const niveles = q('h1, h2, h3, h4, h5, h6').map((e) => Number(e.tagName[1]));
  const salto = niveles.findIndex((n, i) => i > 0 && n > niveles[i - 1] + 1);
  ok(salto === -1, `${ruta}: los títulos no se saltan niveles` + (salto === -1 ? '' : ` (h${niveles[salto - 1]} → h${niveles[salto]})`));
  const dentroDeP = q('p details, p ul, p ol, p div, p section, p article');
  ok(dentroDeP.length === 0, `${ruta}: ningún bloque dentro de un párrafo` + (dentroDeP.length ? ` (${dentroDeP[0].tagName})` : ''));
  ok(q('head title').length === 1 && q('head meta[name="description"]').length === 1 && q('head link[rel="canonical"]').length === 1,
    `${ruta}: título, descripción y canonical en el <head>`);

  // Todo script en línea que se ejecuta lleva el nonce de la CSP; los bloques de datos no se ejecutan.
  const enLinea = q('script:not([src])').filter((s) => !['application/ld+json', 'application/json'].includes(s.getAttribute('type') ?? ''));
  ok(enLinea.every((s) => s.getAttribute('nonce') === cspNonce(csp)), `${ruta}: los ${enLinea.length} scripts en línea llevan el nonce de la CSP`);
  ok(q('[style], [onclick], [onload], style').length === 0, `${ruta} sin estilos ni manejadores en línea (los bloquearía la CSP)`);
  ok(q('link[href*="fonts.googleapis"], link[href*="gstatic"]').length === 0, `${ruta} no carga nada de Google Fonts`);
  // Sin foto personal: las únicas imágenes son las capturas de proyectos, con alt y medidas.
  const imgs = q('img, picture');
  ok(!r.body.includes('/assets/foto') && imgs.every((i) => i.matches('img.captura')
    && /^\/assets\/proyectos\/[\w-]+\.webp\?v=[0-9a-f]{8}$/.test(i.getAttribute('src') ?? '')
    && (i.getAttribute('alt') ?? '').length > 5 && i.getAttribute('width') === '720' && i.getAttribute('height') === '450'
    && i.getAttribute('loading') === 'lazy'), `${ruta}: sin foto; solo capturas de proyectos con alt, medidas y carga diferida (${imgs.length})`);
  const conCaptura = d.projects.filter((p) => p.captura);
  ok(conCaptura.length >= 3 && q('#projects .card img.captura').length === conCaptura.length,
    `${ruta}: cada proyecto con sitio publicado muestra su captura (${conCaptura.length})`);
  const archivados = compartido.projects.filter((p) => p.archivo).map((p) => d.project_text[p.key][0]);
  const titulosWeb = q('#projects .card h3').map((h) => h.textContent);
  ok(archivados.length > 0 && archivados.every((a) => !titulosWeb.includes(a)) && titulosWeb.length <= 10,
    `${ruta}: ${titulosWeb.length} proyectos en la web; los ${archivados.length} archivados no aparecen`);

  // Todo recurso propio que pide la página existe en public/assets/.
  const faltan: string[] = [];
  for (const n of q('[href], [src]')) {
    for (const at of ['href', 'src']) {
      const u = n.getAttribute(at) ?? '';
      if (u.startsWith('/assets/') && !existsSync(path.join(RAIZ, 'public', u.split('?')[0]))) faltan.push(u);
    }
  }
  ok(faltan.length === 0, `${ruta}: existen todos los archivos de /assets/ que enlaza` + (faltan.length ? ` (faltan ${faltan.join(', ')})` : ''));
  ok((r.body.match(/\/assets\/(style\.css|cv\.js|tema\.js|og\.jpg|cv-[\w-]+\.pdf)\?v=[0-9a-f]{8}/g) ?? []).length >= 6,
    `${ruta} versiona CSS, JS, imagen para redes y PDF por contenido (?v=hash)`);

  // Funciones con JavaScript: ocultas de inicio (sin JS la página queda completa) y con sus textos.
  for (const id of ['buscador', 'tema', 'compartir']) {
    if (!doc.getElementById(id)?.hasAttribute('hidden')) ok(false, `${ruta}: #${id} existe y empieza oculto`);
  }
  ok(q('button[data-copiar][hidden]').length === 2, `${ruta}: dos botones «Copiar correo», ocultos sin JavaScript`);
  let tj: Record<string, unknown> | null = null;
  try { tj = JSON.parse(doc.getElementById('cv-textos')?.textContent ?? ''); } catch { /* inválido */ }
  ok(!!tj && 'buscar' in tj && 'secciones' in tj && String(tj.url).startsWith('http'), `${ruta}: textos de la interfaz en JSON válido`);
  const tema = q('script[src*="tema.js"]');
  ok(r.body.indexOf('tema.js') < r.body.search(/rel="stylesheet" href="\/assets\/style\.css/) && tema.length === 1 && !tema[0].hasAttribute('defer') && !tema[0].hasAttribute('async'),
    `${ruta}: tema.js va antes del CSS y sin defer (no parpadea el tema)`);

  let ld: Record<string, unknown> | null = null;
  try { ld = JSON.parse(q('script[type="application/ld+json"]')[0]?.textContent ?? ''); } catch { /* inválido */ }
  const va = q('script[src="/_vercel/insights/script.js"]');
  ok(va.length === 1 && va[0].hasAttribute('defer') && va[0].getAttribute('nonce') === cspNonce(csp),
    `${ruta}: con ANALITICA=on en producción carga Vercel Web Analytics (mismo dominio, con nonce y defer)`);
  const grafo = (ld?.['@graph'] ?? []) as Record<string, unknown>[];
  const yo = grafo.find((n) => n['@type'] === 'Person');
  ok(!!yo && !String(yo.url).includes('github.com') && String(yo['@id']).endsWith('#persona'), `${ruta}: JSON-LD con la persona y la URL del CV`);
  const arts = grafo.filter((n) => n['@type'] === 'ScholarlyArticle');
  ok(arts.length === compartido.publications.length && arts.every((x) => (x.author as Record<string, unknown>[]).some((au) => au['@id'] === yo?.['@id'])
    && /^\d{4}$/.test(String(x.datePublished)) && (x.isPartOf as Record<string, unknown>)?.['@type'] === 'PublicationIssue'),
    `${ruta}: JSON-LD con los ${arts.length} artículos, enlazados como autor, con año, volumen y número`);

  ok(q('a[rel="me noopener"]').length === 3, `${ruta}: GitHub, LinkedIn y ORCID con rel="me"`);
  const otro = lang === 'es' ? 'en' : 'es';
  ok(q(`a[hreflang="${otro}"][lang="${otro}"]`).length >= 1, `${ruta}: el enlace al otro idioma declara lang y hreflang`);
  ok(q('meta[property="og:image:width"]').length === 1 && q('meta[property="og:image:alt"]').length === 1, `${ruta}: Open Graph con medidas y texto alternativo de la imagen`);

  // Contenido: cada proyecto y cada sección del menú aparecen.
  const titulos = q('#projects .card h3').map((h) => h.textContent);
  for (const p of d.projects) {
    const [titulo] = d.project_text[p.key];
    if (!titulos.includes(titulo)) ok(false, `${ruta} muestra el proyecto «${titulo}»`);
  }
  ok(compartido.projects.every((p) => d.project_text[p.key]) && compartido.projects.length === Object.keys(d.project_text).length,
    `${ruta}: todos los proyectos (también los archivados) tienen texto (${compartido.projects.length})`);
  for (const id of Object.keys(d.nav)) {
    if (q(`section#${id}`).length !== 1) ok(false, `${ruta}: existe la sección #${id} del menú`);
  }
  ok(q('#projects .card .fecha time[datetime]').length === d.projects.length, `${ruta}: cada proyecto muestra su fecha`);
  const perfilesEnlaces = q('details.perfiles a[download]').map((a) => a.getAttribute('href') ?? '');
  ok(perfilesEnlaces.length === 2 && perfilesEnlaces.every((u) => new RegExp(`^/assets/cv-${lang}-(iot|web)\\.pdf\\?v=[0-9a-f]{8}$`).test(u)),
    `${ruta}: el menú «CV por perfil» ofrece los dos perfiles en ${lang}`);
  ok(q('#skills .chips li svg.tico').length === Object.values(d.skills).flat().length, `${ruta}: cada competencia lleva ícono`);
  // Íconos: el HTML solo lleva <use href="/assets/iconos.svg?v=…#id">; los trazos están en el sprite.
  const sprite = readFileSync(path.join(RAIZ, 'public', 'assets', 'iconos.svg'), 'utf8');
  const usos = q('svg use').map((u) => u.getAttribute('href') ?? '');
  const sinSimbolo = [...new Set(usos.map((u) => u.split('#')[1]))].filter((id) => !sprite.includes(`<symbol id="${id}"`));
  ok(usos.length > 50 && usos.every((u) => /^\/assets\/iconos\.svg\?v=[0-9a-f]{8}#[\w-]+$/.test(u)) && sinSimbolo.length === 0,
    `${ruta}: los ${usos.length} íconos usan el sprite y todos sus símbolos existen` + (sinSimbolo.length ? ` (faltan ${sinSimbolo.join(', ')})` : ''));
  const sinIcono = q('li').filter((li) => li.querySelector('use[href$="#g-cubo"]')).map((li) => li.textContent?.trim());
  ok(sinIcono.length === 0, `${ruta}: cada tecnología tiene logotipo o ícono propio` + (sinIcono.length ? ` (con el genérico: ${sinIcono.join(', ')})` : ''));
  // (El sol y la luna del botón de tema siguen en línea: son dos y solo aparecen una vez.)
  ok(q('svg.tico path, svg.ico path').length === 0, `${ruta}: el HTML no repite trazos de íconos`);
  const kb = Math.round(Buffer.byteLength(r.body) / 1024);
  ok(kb < 180, `${ruta}: el HTML pesa ${kb} KB (límite 180 KB; con los trazos en línea eran 368)`);
  ok(d.focus.length > 0 && q('.hero .enfoque li svg').length === d.focus.length, `${ruta}: el encabezado muestra las ${d.focus.length} áreas de enfoque con ícono`);
}

// ── Los dos idiomas tienen la misma estructura ──
const es = cvData('es');
const en = cvData('en');
ok(JSON.stringify(Object.keys(es)) === JSON.stringify(Object.keys(en)), 'español e inglés tienen las mismas claves');
ok(es.experience[0].groups.length === en.experience[0].groups.length && Object.keys(es.skills).length === Object.keys(en.skills).length,
  'misma cantidad de grupos de experiencia y de competencias');
ok(JSON.stringify(Object.keys(es.project_text)) === JSON.stringify(Object.keys(en.project_text)), 'los mismos proyectos en los dos idiomas');
ok(compartido.projects.every((p) => /^\d{4}-(0[1-9]|1[0-2])$/.test(p.date)), 'cada proyecto tiene fecha AAAA-MM');

// ── API JSON ──
let r = await pedir('/api/cv.json?lang=en');
const j = JSON.parse(r.body);
ok(r.status === 200 && j.lang === 'en', '/api/cv.json?lang=en devuelve el CV en inglés');
ok(r.h.get('access-control-allow-origin') === '*', '/api/cv.json se puede leer desde otros sitios (CORS)');
ok((r.h.get('cache-control') ?? '').includes('s-maxage=86400'), '/api/cv.json se guarda un día en la CDN');
ok(j.profile?.name === compartido.profile.name, '/api/cv.json trae el perfil');
ok(!('ui' in j) && !('photo' in (j.profile ?? {})), '/api/cv.json sin textos de interfaz ni foto');
ok(!j.projects.some((p: { archivo?: boolean }) => p.archivo) && j.projects.length === compartido.projects.filter((p) => !p.archivo).length,
  '/api/cv.json trae los mismos proyectos que la web (sin los archivados)');

// ── Perfiles por tipo de vacante (datos/perfiles.json) ──
for (const [clave, perfil] of Object.entries(perfiles)) {
  for (const l of ['es', 'en'] as const) {
    let error = '';
    try {
      const pd = perfilar(cvData(l, { conArchivo: true }), perfil);
      if (pd.experience.length !== cvData(l).experience.length) error = 'no incluye todas las experiencias';
      else if (Object.keys(pd.skills).length !== Object.keys(cvData(l).skills).length) error = 'no incluye todos los grupos de competencias';
      else if (pd.summary.length < 200) error = 'resumen demasiado corto';
      else if (!pd.projects.length || pd.achievements.some((a) => !a)) error = 'proyectos o logros vacíos';
      else cvRendercv(pd, false, '', { conLogros: true });
    } catch (e) { error = (e as Error).message; }
    ok(error === '', `perfil «${clave}» (${l}) se arma con datos reales del CV` + (error ? `: ${error}` : ''));
  }
}
ok(!('phone' in (j.profile ?? {})) && j.profile?.email, '/api/cv.json no publica el teléfono (sí el correo)');
r = await pedir('/api/cv.json?lang=xx');
ok(JSON.parse(r.body).lang === 'es', 'un idioma desconocido cae en español');

// ── Señal en vivo del sensor (/api/senal), contra el receptor falso ──
r = await pedir('/api/senal');
const sv = JSON.parse(r.body);
ok(r.status === 200 && sv.estacion === 'PRUEBA1' && sv.tasa === 100 && sv.unidades === 'gal'
  && sv.x.length === 512 && sv.y.length === 512 && sv.z.length === 512,
  `/api/senal entrega las últimas 512 muestras de cada eje del sensor (${sv.estacion}, ${sv.tasa} Hz)`);
const picoX = Math.max(...sv.x.map(Math.abs));
ok(Math.abs(picoX - 0.980665) < 0.01 && Math.abs(sv.y[0] - 0.4903) < 0.001, `/api/senal convierte de g a gal (pico de X: ${picoX.toFixed(4)} gal)`);
ok((r.h.get('cache-control') ?? '').includes('s-maxage=1'), '/api/senal se guarda 1 s en la CDN (la Raspberry recibe a lo más una petición por segundo)');
ok(sv.disponible === true && JSON.stringify(Object.keys(sv).sort()) === JSON.stringify(['disponible', 'estacion', 'nombre', 'red', 'segundos_sin_datos', 'tasa', 'ultimo', 'unidades', 'x', 'y', 'z'].sort()),
  '/api/senal solo entrega los campos del monitor (sin la dirección del receptor)');
r = await pedir('/api/senal?url=https://evil.example');
ok(JSON.parse(r.body).estacion === 'PRUEBA1', '/api/senal ignora parámetros: no se le puede pedir otra dirección');

// ── Último sismo real registrado por la red (lib/sismo.ts), con filas de ejemplo ──
const filas = [
  { id: 'e1', name: 'Sismo de ejemplo', date: '2026-12-09', mag: 5.1, pga: { CICR1: 0.01 }, pagina: '/sismos/ejemplo/', ejemplo: true },
  { id: 'e2', name: 'Sismo sin ficha', date: '2026-12-08', mag: 4, pga: { CICR1: 0.002 }, pagina: '/fuera/', ejemplo: false },
  { id: 'e3', name: 'Sismo real', date: '2026-12-03', mag: 3.77, pga: { CICR1: 0.000915306, OTRA1: 0.0004 }, pagina: '/sismos/ocotillo-2026-12-03/', ejemplo: false },
];
const sis = elegirSismo(filas);
ok(sis?.nombre === 'Sismo real' && sis.estacion === 'CICR1' && sis.pgaGal === 0.9 && sis.ficha.endsWith('/sismos/ocotillo-2026-12-03/'),
  `el monitor solo toma sismos reales con ficha, y la estación con mayor PGA en gal (${sis?.nombre}, ${sis?.estacion}, ${sis?.pgaGal} gal)`);
ok(elegirSismo([filas[0]]) === null && elegirSismo('nada') === null, 'sin sismos reales, el monitor no muestra ninguno');
ok(leerConfigSupabase('url: "https://abc123.supabase.co", key: "sb_publishable_abcDEF123_xyz"')?.url === 'https://abc123.supabase.co'
  && leerConfigSupabase('url: "https://evil.example", key: "sb_publishable_abcDEF123_xyz"') === null
  && leerConfigSupabase('url: "https://abc123.supabase.co", key: "sb_secret_abcDEF123"') === null,
  'la configuración de Supabase solo se acepta con una dirección *.supabase.co y una clave publicable');

// ── Rutas auxiliares ──
r = await pedir('/health');
const h = JSON.parse(r.body);
ok(r.status === 200 && h.status === 'ok' && h.cv_updated === compartido.updated && h.version === paquete.version
  && JSON.stringify(Object.keys(h).sort()) === '["cv_updated","status","version"]',
  `/health responde ok con la versión del sitio (${paquete.version}) y sin anunciar las de Node o Next.js`);

// ── Versiones ──
ok(/^\d+\.\d+\.\d+$/.test(paquete.version), `package.json tiene una versión semántica (${paquete.version})`);
const changelog = readFileSync(path.join(RAIZ, 'CHANGELOG.md'), 'utf8');
ok(changelog.includes('## [Sin publicar]') && changelog.includes(`## [${paquete.version}] · `),
  `CHANGELOG.md tiene la sección [${paquete.version}] y la de cambios sin publicar`);
r = await pedir('/');
ok(r.body.includes(`>v${paquete.version}</a>`) && r.body.includes(`/blob/v${paquete.version}/CHANGELOG.md`),
  `el pie muestra la versión v${paquete.version} con enlace a su registro de cambios`);
r = await pedir('/sitemap.xml');
ok(r.status === 200 && r.body.includes(`<lastmod>${compartido.updated}</lastmod>`), `/sitemap.xml usa la fecha real de actualización (${compartido.updated})`);
ok(r.body.startsWith('<?xml') && (r.body.match(/<url>/g) ?? []).length === 2 && r.body.trimEnd().endsWith('</urlset>'), '/sitemap.xml es XML con las dos páginas');
r = await pedir('/robots.txt');
ok(r.status === 200 && r.body.includes('Sitemap: '), '/robots.txt apunta al sitemap');
r = await pedir('/no-existe');
ok(r.status === 404 && r.body.includes('noindex'), 'una ruta desconocida da 404 con noindex');
r = await pedir('/', 'POST');
ok(r.status === 405 && r.h.get('allow') === 'GET, HEAD', 'POST responde 405 (el sitio no recibe datos)');

// ── SITE_URL: la URL canónica no depende del Host de la petición ──
ok(siteUrl('/en', 'atacante.example', { SITE_URL: 'https://cv.ejemplo.dev' }) === 'https://cv.ejemplo.dev/en', 'con SITE_URL, las URL absolutas ignoran un Host falso');
ok(siteUrl('/', 'atacante.example', { VERCEL: '1' }) === SITIO_PUBLICO + '/' && SITIO_PUBLICO.startsWith('https://'), `en Vercel sin SITE_URL se usa la dirección pública con https (${SITIO_PUBLICO})`);
ok(siteUrl('/', 'cv.otro-dominio.mx').startsWith('https://'), 'fuera de localhost, la URL es https aunque el servidor no lo diga');

// ── Archivos ──
const assets = path.join(RAIZ, 'public', 'assets');
for (const f of ['cv-es.pdf', 'cv-en.pdf', 'cv-es-diseno.pdf', 'cv-en-design.pdf', 'og.jpg', 'cv.js', 'tema.js', 'fonts/ibm-plex-sans-400.woff2']) {
  if (!existsSync(path.join(assets, f))) ok(false, `existe public/assets/${f}`);
}
ok(!readdirSync(assets).some((f) => f.startsWith('foto')), 'no hay archivos de foto en public/assets/');
// og.jpg (la imagen al compartir el enlace): JPEG de 1200×630 y ligero. Se lee el tamaño del
// marcador SOF del JPEG; herramientas/og.mjs la genera.
const og = readFileSync(path.join(assets, 'og.jpg'));
let ogAncho = 0, ogAlto = 0;
for (let i = 2; i < og.length - 9;) {
  if (og[i] !== 0xff) { i++; continue; }
  const m = og[i + 1];
  if (m >= 0xc0 && m <= 0xc3) { ogAlto = og.readUInt16BE(i + 5); ogAncho = og.readUInt16BE(i + 7); break; }
  i += 2 + og.readUInt16BE(i + 2);
}
ok(og[0] === 0xff && og[1] === 0xd8 && ogAncho === 1200 && ogAlto === 630 && og.length < 300 * 1024,
  `og.jpg es un JPEG de 1200×630 de menos de 300 KB (${ogAncho}×${ogAlto}, ${Math.round(og.length / 1024)} KB)`);
// Lo que style.css pide con url(…?v=hash) se guarda un año: la huella debe ser la del archivo actual.
const css = readFileSync(path.join(assets, 'style.css'), 'utf8');
const urlsCss = [...css.matchAll(/url\("([\w./-]+)\?v=([0-9a-f]{8})"\)/g)];
const malas = urlsCss.filter(([, f, v]) => !existsSync(path.join(assets, f))
  || createHash('md5').update(readFileSync(path.join(assets, f))).digest('hex').slice(0, 8) !== v).map(([, f]) => f);
ok(urlsCss.length >= 2 && malas.length === 0, 'style.css pide el fondo con la huella al día (?v=hash)' + (malas.length ? ` (cambiar: ${malas.join(', ')})` : ''));

// ── El PDF sencillo corresponde a los datos ──
// «npm run pdf» guarda la huella de los datos con que generó los PDF. Si cambiaron y no se
// regeneró, falla aquí.
let firma: { sitio?: string; huellas?: Record<string, string> } = {};
try { firma = JSON.parse(readFileSync(path.join(assets, 'cv-pdf.json'), 'utf8')); } catch { /* sin firma */ }
for (const l of ['es', 'en'] as const) {
  const alDia = firma.huellas?.[l] === huella(cvData(l), firma.sitio ?? '');
  ok(alDia, `public/assets/cv-${l}.pdf está al día con los datos` + (alDia ? '' : ' — corre: npm run pdf'));
}
const enPdf = JSON.stringify(cvRendercv(es));
ok(es.achievements.length >= 4 && enPdf.includes(es.sections.logros), 'los logros clave están en la web y en el PDF');
// Perfiles publicados (cv-<idioma>-<perfil>.pdf) y PDF con diseño: corresponden a los datos.
for (const [clave, perfil] of Object.entries(perfiles)) {
  for (const l of ['es', 'en'] as const) {
    const archivo = `cv-${l}-${clave}.pdf`;
    const alDia = existsSync(path.join(assets, archivo)) && (firma as { perfiles?: Record<string, string> }).perfiles?.[`${l}-${clave}`] === huellaPerfil(cvData(l, { conArchivo: true }), perfil, firma.sitio ?? '');
    ok(alDia, `public/assets/${archivo} está publicado y al día` + (alDia ? '' : ' — corre: npm run pdf'));
  }
}
let diseno: { sitio?: string; huellas?: Record<string, string> } = {};
try { diseno = JSON.parse(readFileSync(path.join(assets, 'cv-diseno.json'), 'utf8')); } catch { /* sin firma */ }
for (const l of ['es', 'en'] as const) {
  const alDia = diseno.huellas?.[l] === huellaDiseno(cvData(l), diseno.sitio ?? '');
  ok(alDia, `el PDF con diseño (${l}) se generó de los datos actuales` + (alDia ? '' : ' — corre: npm run pdf:diseno'));
}
for (const p of es.projects) {
  if (p.pdf && !enPdf.includes(JSON.stringify(rcvMd(es.project_text[p.key][0])).slice(1, -1))) ok(false, `el PDF incluye el proyecto «${es.project_text[p.key][0]}»`);
}

let vercel: Record<string, unknown> | null = null;
try { vercel = JSON.parse(readFileSync(path.join(RAIZ, 'vercel.json'), 'utf8')); } catch { /* inválido */ }
ok(!!vercel && vercel.framework === 'nextjs' && !('routes' in vercel) && !('functions' in vercel), 'vercel.json válido, con Next.js y sin el runtime de PHP');
ok(!existsSync(path.join(RAIZ, 'api', 'index.php')) && !existsSync(path.join(RAIZ, 'src', 'data.php')), 'ya no queda código PHP del sitio');

// ── Revisión semanal de enlaces (herramientas/enlaces.ts), sin salir a internet ──
const enlaces = enlacesDelCv();
ok(enlaces.length >= 10 && enlaces.every((u) => u.startsWith('https://')), `la revisión de enlaces encuentra los ${enlaces.length} enlaces externos del CV, todos https`);
ok(!enlaces.some((u) => u.includes(new URL(SITIO_PUBLICO).host)), 'la revisión de enlaces no incluye el propio sitio (lo vigila el monitor)');
const archivados = JSON.stringify(compartido).match(/https?:\/\/[^"\s)\\]+/g)!.filter((u) => !JSON.stringify([cvData('es'), cvData('en')]).includes(u));
ok(archivados.every((u) => !enlaces.includes(u)), 'la revisión de enlaces omite los proyectos archivados');
ok(clasificar('https://x.vercel.app', 200, 'https://x.vercel.app/').estado === 'ok', 'enlaces: 200 cuenta como vivo');
ok(clasificar('https://x.vercel.app', 404, 'https://x.vercel.app/').estado === 'roto', 'enlaces: 404 cuenta como roto');
ok(clasificar('https://x.vercel.app', 401, 'https://x.vercel.app/').estado === 'roto', 'enlaces: un demo protegido (401) cuenta como roto');
ok(clasificar('https://x.vercel.app', 200, 'https://vercel.com/login?next=x').estado === 'roto', 'enlaces: un demo que manda a iniciar sesión en Vercel cuenta como roto');
ok(clasificar('https://www.linkedin.com/in/x', 999, 'https://www.linkedin.com/in/x').estado === 'no verificable', 'enlaces: el bloqueo anti-bots de LinkedIn (999) no cuenta como roto');
{
  const intentos: Record<string, number> = {};
  const falso = async (u: string) => {
    intentos[u] = (intentos[u] ?? 0) + 1;
    if (u.includes('caido')) throw Object.assign(new Error('fetch failed'), { cause: { code: 'ENOTFOUND' } });
    if (u.includes('tropiezo') && intentos[u] === 1) return { status: 503, url: u };
    return { status: 200, url: u };
  };
  const r = await revisar(['https://caido.example', 'https://tropiezo.example', 'https://bien.example'], falso, 0);
  ok(r[0].estado === 'roto' && r[0].detalle === 'ENOTFOUND' && intentos['https://caido.example'] === 2, 'enlaces: un dominio que no existe sale roto tras 2 intentos');
  ok(r[1].estado === 'ok' && intentos['https://tropiezo.example'] === 2, 'enlaces: un tropiezo pasajero (503 y luego 200) no da falsa alarma');
  ok(r[2].estado === 'ok' && intentos['https://bien.example'] === 1, 'enlaces: un enlace vivo se pide una sola vez');
}

console.log(`\nCV: ${total - fallas} de ${total} pruebas bien`);
process.exit(fallas ? 1 : 0);
