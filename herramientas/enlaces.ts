// Revisa que los enlaces externos que muestra el CV (demos, repositorios, publicaciones,
// perfiles) sigan abriendo. La corre cada semana .github/workflows/enlaces.yml; a mano:
//
//   npm run enlaces
//
// Sale con código 1 si algún enlace está roto. Si corre en GitHub Actions, además deja la
// tabla en el resumen de la ejecución y la escribe en enlaces-rotos.md para el aviso (issue).
import { appendFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SITIO_PUBLICO } from '../lib/cv-core.ts';
import { cvData } from '../lib/datos-node.ts';

export type Estado = 'ok' | 'no verificable' | 'roto';
export interface Resultado { url: string; estado: Estado; detalle: string }

/** Sitios que bloquean a los robots: si responden con su código anti-bots no es un enlace roto. */
const ANTIBOTS: Record<string, number[]> = {
  'www.linkedin.com': [999, 429],
  'linkedin.com': [999, 429],
};

/** Los enlaces externos que ve quien abre el CV (en los dos idiomas, sin proyectos archivados). */
export function enlacesDelCv(): string[] {
  const texto = JSON.stringify([cvData('es'), cvData('en')]);
  const propio = new URL(SITIO_PUBLICO).host;
  const urls = new Set(texto.match(/https?:\/\/[^"\s)\\]+/g) ?? []);
  return [...urls].filter((u) => new URL(u).host !== propio).sort();
}

/** Decide si una respuesta cuenta como enlace vivo. */
export function clasificar(url: string, status: number, urlFinal: string): Omit<Resultado, 'url'> {
  const host = new URL(url).host;
  if (ANTIBOTS[host]?.includes(status)) return { estado: 'no verificable', detalle: `${status} (bloqueo anti-bots)` };
  // Un demo de Vercel con protección manda a iniciar sesión: el reclutador no lo puede abrir.
  const final = new URL(urlFinal || url);
  if (final.host === 'vercel.com' && /login|sso/.test(final.pathname)) return { estado: 'roto', detalle: 'pide iniciar sesión en Vercel' };
  if (status === 401 || status === 403) return { estado: 'roto', detalle: `${status} (acceso restringido)` };
  if (status >= 200 && status < 400) return { estado: 'ok', detalle: String(status) };
  return { estado: 'roto', detalle: String(status) };
}

type Pedir = (url: string) => Promise<{ status: number; url: string }>;

const pedirReal: Pedir = async (url) => {
  const r = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(20_000),
    headers: { 'user-agent': 'Mozilla/5.0 (revision-semanal-de-enlaces-del-cv)', accept: 'text/html,*/*' },
  });
  await r.body?.cancel();
  return { status: r.status, url: r.url };
};

/** Revisa cada enlace (hasta 2 intentos, para no alarmar por un tropiezo de red). */
export async function revisar(urls: string[], pedir: Pedir = pedirReal, esperaMs = 5_000): Promise<Resultado[]> {
  return Promise.all(urls.map(async (url) => {
    let ultimo: Omit<Resultado, 'url'> = { estado: 'roto', detalle: 'sin respuesta' };
    for (let intento = 1; intento <= 2; intento++) {
      try {
        const r = await pedir(url);
        ultimo = clasificar(url, r.status, r.url);
      } catch (e) {
        const causa = (e as { cause?: { code?: string } }).cause?.code;
        ultimo = { estado: 'roto', detalle: causa ?? ((e as Error).name === 'TimeoutError' ? 'tardó más de 20 s' : (e as Error).message) };
      }
      if (ultimo.estado !== 'roto') break;
      if (intento === 1) await new Promise((r) => setTimeout(r, esperaMs));
    }
    return { url, ...ultimo };
  }));
}

export function tabla(resultados: Resultado[]): string {
  const icono = { ok: '✅', 'no verificable': '⚠️', roto: '❌' } as const;
  return ['| | Enlace | Respuesta |', '|---|---|---|',
    ...resultados.map((r) => `| ${icono[r.estado]} | ${r.url} | ${r.detalle} |`)].join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const resultados = await revisar(enlacesDelCv());
  const rotos = resultados.filter((r) => r.estado === 'roto');
  for (const r of resultados) console.log(`${r.estado.padEnd(15)} ${r.detalle.padEnd(28)} ${r.url}`);
  console.log(`\n${resultados.length} enlaces: ${resultados.length - rotos.length} bien, ${rotos.length} rotos`);

  if (process.env.GITHUB_ACTIONS) {
    const md = `${rotos.length ? `**${rotos.length} enlace(s) roto(s)** en el CV publicado.` : 'Todos los enlaces del CV abren.'}\n\n${tabla(resultados)}\n`;
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Revisión de enlaces\n\n${md}`);
    writeFileSync('enlaces-rotos.md', md);
    for (const r of rotos) console.log(`::error::Enlace roto (${r.detalle}): ${r.url}`);
  }
  process.exit(rotos.length ? 1 : 0);
}
