// Lee el CV desde datos/*.json para las herramientas y pruebas que corren con Node
// directamente (sin Next.js). La web usa lib/cv.ts.
import { readFileSync } from 'node:fs';
import { armarCv, type Compartido, type Cv, type Idioma, type Lang } from './cv-core.ts';
import type { Perfil } from './rendercv-core.ts';

const leer = (f: string) => JSON.parse(readFileSync(new URL(`../datos/${f}`, import.meta.url), 'utf8'));

export const compartido: Compartido = leer('compartido.json');

/** Perfiles por tipo de vacante (datos/perfiles.json), sin la nota explicativa. */
export const perfiles: Record<string, Perfil> = Object.fromEntries(
  Object.entries(leer('perfiles.json')).filter(([k]) => !k.startsWith('_')),
) as Record<string, Perfil>;

export function cvData(lang: Lang, opciones: { conArchivo?: boolean } = {}): Cv {
  return armarCv(compartido, leer(`${lang}.json`) as Idioma, opciones);
}
