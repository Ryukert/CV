// El último sismo REAL registrado por la red (tabla «events» del Supabase del Ecosistema de riesgo
// sísmico de Tijuana, solo filas con ejemplo = false y ficha publicada). Lo muestra el monitor.
//
// La dirección de Supabase y su clave publicable (de solo lectura, ya visible en el sitio del
// Ecosistema) se toman de su js/config.js publicado: si cambian allá, el CV los sigue. Solo se
// aceptan direcciones https://<proyecto>.supabase.co y claves sb_publishable_…. El resultado se
// guarda 10 minutos; si algo falla, el monitor simplemente no muestra el sismo.

export const ECOSISTEMA = 'https://ecosistemariesgosismicotijuana.vercel.app';

export interface Sismo {
  nombre: string;
  fecha: string;          // AAAA-MM-DD
  mag: number | null;
  estacion: string;       // la estación con mayor PGA
  pgaGal: number;         // su PGA, en gal
  ficha: string;          // dirección completa de la ficha del sismo en el Ecosistema
}

/** Dirección y clave publicable de Supabase en el js/config.js del Ecosistema, o null. */
export function leerConfigSupabase(js: string): { url: string; key: string } | null {
  const url = /url:\s*["'](https:\/\/[a-z0-9]+\.supabase\.co)["']/.exec(js)?.[1];
  const key = /key:\s*["'](sb_publishable_[A-Za-z0-9_-]{10,80})["']/.exec(js)?.[1];
  return url && key ? { url, key } : null;
}

/** El sismo más reciente con ficha y PGA medida, a partir de las filas de «events». */
export function elegirSismo(filas: unknown): Sismo | null {
  if (!Array.isArray(filas)) return null;
  for (const f of filas as Record<string, unknown>[]) {
    if (!f || f.ejemplo !== false) continue;                                   // solo datos reales
    const pagina = String(f.pagina ?? '');
    const fecha = String(f.date ?? '');
    if (!/^\/sismos\/[a-z0-9-]+\/$/.test(pagina) || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) continue;
    const pga = (f.pga && typeof f.pga === 'object' ? f.pga : {}) as Record<string, unknown>;
    let estacion = '', g = 0;
    for (const [k, v] of Object.entries(pga)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > g && /^[A-Z0-9-]{2,12}$/.test(k)) { estacion = k; g = v; }
    }
    if (!estacion) continue;
    return {
      nombre: String(f.name ?? '').slice(0, 120),
      fecha,
      mag: typeof f.mag === 'number' && Number.isFinite(f.mag) ? f.mag : null,
      estacion,
      pgaGal: Math.round(g * 980.665 * 100) / 100,
      ficha: ECOSISTEMA + pagina,
    };
  }
  return null;
}

/** El último sismo real registrado por la red, o null (sin conexión, sin sismos, o SISMO=off). */
export async function ultimoSismo(): Promise<Sismo | null> {
  if ((process.env.SISMO ?? '').trim() === 'off') return null;
  try {
    const opciones = { next: { revalidate: 600 }, signal: AbortSignal.timeout(2500) } as RequestInit;
    const js = await (await fetch(`${ECOSISTEMA}/js/config.js`, opciones)).text();
    const cfg = leerConfigSupabase(js);
    if (!cfg) return null;
    const consulta = `${cfg.url}/rest/v1/events?select=id,name,date,mag,pga,pagina,ejemplo&ejemplo=eq.false&pagina=not.is.null&order=date.desc&limit=5`;
    const r = await fetch(consulta, { ...opciones, headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` } });
    if (!r.ok) return null;
    return elegirSismo(await r.json());
  } catch {
    return null;
  }
}
