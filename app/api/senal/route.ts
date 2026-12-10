// GET /api/senal — la señal en vivo del acelerómetro P-Alert de la red UABC (la misma que muestra
// el Ecosistema de riesgo sísmico de Tijuana), para el monitor del encabezado.
//
// El navegador no habla con la Raspberry: la CSP solo permite el propio sitio. Este servidor
// pide los datos al receptor y entrega lo justo: las últimas 512 muestras de cada eje, en gal.
//
// La dirección del receptor (un túnel de Cloudflare que cambia cuando la Raspberry se reinicia)
// se toma de la configuración publicada del Ecosistema (shm/config.js): al actualizarla allá,
// el CV la sigue solo. RECEPTOR_URL la fija a mano (también «off» para apagar la señal en vivo).
//
// Solo se aceptan direcciones https de trycloudflare.com: nadie puede usar esta ruta para que
// el servidor pida otras direcciones. Vercel guarda la respuesta 1 s, así que la Raspberry recibe
// a lo más una petición por segundo aunque haya muchas personas viendo el CV.

export const dynamic = 'force-dynamic';

const CONFIG_ECOSISTEMA = 'https://ecosistemariesgosismicotijuana.vercel.app/shm/config.js';
const TUNEL = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/;
const GAL = 980.665;
const MUESTRAS = 512;

let receptor: { url: string; hasta: number } | null = null;
let sensor: { datos: Sensor; hasta: number } | null = null;

interface Sensor { serie: string; estacion?: string; nombre?: string; red?: string; tasa?: number; activo?: boolean; segundos_sin_datos?: number }

async function pedir(url: string, ms: number): Promise<Response> {
  const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(ms), redirect: 'error' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
}

/** La dirección del receptor: RECEPTOR_URL o la de shm/config.js del Ecosistema (se vuelve a leer cada 5 min). */
async function direccion(): Promise<string | null> {
  const fija = (process.env.RECEPTOR_URL ?? '').trim().replace(/\/+$/, '');
  if (fija === 'off') return null;
  if (fija) return fija;
  if (receptor && receptor.hasta > Date.now()) return receptor.url;
  const js = await (await pedir(CONFIG_ECOSISTEMA, 4000)).text();
  const url = /receptor:\s*\{\s*url:\s*['"]([^'"]+)['"]/.exec(js)?.[1]?.replace(/\/+$/, '') ?? '';
  if (!TUNEL.test(url)) throw new Error('la configuración del Ecosistema no trae un túnel válido');
  receptor = { url, hasta: Date.now() + 5 * 60_000 };
  return url;
}

const numeros = (v: unknown): number[] => (Array.isArray(v) ? v.filter((n): n is number => typeof n === 'number' && Number.isFinite(n)) : []);
const enGal = (v: number[]) => v.slice(-MUESTRAS).map((n) => Math.round(n * GAL * 10000) / 10000);

function respuesta(cuerpo: unknown, estado: number, cache: string): Response {
  return Response.json(cuerpo, { status: estado, headers: { 'Cache-Control': cache } });
}

export async function GET() {
  try {
    const base = await direccion();
    if (!base) return respuesta({ disponible: false, motivo: 'señal en vivo apagada' }, 200, 'no-store');

    // Qué sensor y su estación (se vuelve a preguntar cada 30 s).
    if (!sensor || sensor.hasta < Date.now()) {
      const e = await (await pedir(`${base}/publico/estado`, 4000)).json() as { sensores?: Sensor[] };
      const ss = e.sensores ?? [];
      const s = ss.find((x) => x.activo !== false) ?? ss[0];
      if (!s || !/^[\w-]{1,40}$/.test(String(s.serie))) throw new Error('el receptor no tiene sensores');
      sensor = { datos: s, hasta: Date.now() + 30_000 };
    }
    const s = sensor.datos;

    const d = await (await pedir(`${base}/publico/senal?serie=${encodeURIComponent(String(s.serie))}`, 4000)).json() as Record<string, unknown>;
    const t = numeros(d.t);
    const x = numeros(d.x), y = numeros(d.y), z = numeros(d.z);
    const n = Math.min(t.length, x.length, y.length, z.length);
    if (n < 64) throw new Error('muy pocas muestras');

    return respuesta({
      disponible: true,
      estacion: String(s.estacion ?? '').slice(0, 20),
      nombre: String(s.nombre ?? '').slice(0, 80),
      red: String(s.red ?? '').slice(0, 10),
      tasa: typeof s.tasa === 'number' && s.tasa > 0 && s.tasa <= 1000 ? s.tasa : 100,
      ultimo: t[n - 1],
      segundos_sin_datos: typeof s.segundos_sin_datos === 'number' ? s.segundos_sin_datos : null,
      unidades: 'gal',
      x: enGal(x.slice(0, n)), y: enGal(y.slice(0, n)), z: enGal(z.slice(0, n)),
    }, 200, 'public, max-age=0, s-maxage=1, stale-while-revalidate=1');
  } catch (e) {
    // Si el túnel cambió, la próxima petición vuelve a leer la configuración del Ecosistema.
    receptor = null;
    sensor = null;
    // Sin señal no es un error del sitio: 200 con disponible: false (el monitor usa la simulación).
    return respuesta({ disponible: false, motivo: 'el sensor no responde', detalle: (e as Error).message.slice(0, 120) }, 200, 'public, max-age=0, s-maxage=5');
  }
}
