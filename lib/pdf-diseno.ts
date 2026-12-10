// HTML del «CV con diseño» (public/assets/cv-es-diseno.pdf y cv-en-design.pdf), armado desde los
// mismos datos que la web: así nunca se queda atrás. herramientas/pdf-diseno.ts lo convierte en PDF
// con Chrome y guarda su huella; tests/humo.ts comprueba que el PDF publicado corresponde a los datos.
//
// Las imágenes y fuentes van como marcadores ({{LOGO}}, {{FUENTE_400}}…) que la herramienta reemplaza:
// así la huella depende solo del contenido y del diseño, no de cómo se incrustan los archivos.
import { createHash } from 'node:crypto';
import type { Cv } from './cv-core.ts';

const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function htmlDiseno(d: Cv, sitio: string): string {
  const en = d.lang === 'en';
  const t = en
    ? { perfil: 'Profile', logros: 'Key achievements', exp: 'Professional experience', proy: 'Selected projects', comp: 'Technical skills', form: 'Education', pubs: 'Publications', certs: 'Certifications', idiomas: 'Languages', otra: 'Additional experience', web: 'Online CV' }
    : { perfil: 'Perfil', logros: 'Logros clave', exp: 'Experiencia profesional', proy: 'Proyectos destacados', comp: 'Competencias técnicas', form: 'Formación', pubs: 'Publicaciones', certs: 'Certificaciones', idiomas: 'Idiomas', otra: 'Otra experiencia', web: 'CV en línea' };
  const web = sitio.replace(/\/+$/, '') + (en ? '/en' : '/');
  const corto = (u: string) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
  const p = d.profile;

  const contacto = [
    `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>`,
    esc(p.phone),
    `<a href="${esc(web)}">${esc(corto(web))}</a>`,
    `<a href="${esc(p.github)}">${esc(corto(p.github))}</a>`,
    `<a href="${esc(p.linkedin)}">LinkedIn</a>`,
    `<a href="${esc(p.orcid)}">ORCID ${esc(p.orcid.split('/').pop())}</a>`,
  ].join('<i>·</i>');

  const experiencia = d.experience.map((j) => `
    <article class="exp">
      <div class="cab"><h3>${esc(j.title)}</h3><span class="per">${esc(j.period)}</span></div>
      <p class="org">${esc(j.org)}</p>
      <p class="intro">${esc(j.intro)}</p>
      <ul>${j.groups.flatMap((g) => g.items).map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
    </article>`).join('');

  const proyectos = d.projects.filter((x) => x.pdf).map((x) => {
    const [titulo, desc] = d.project_text[x.key];
    const enlace = x.demo || x.url;
    return `<article class="proy"><h3>${enlace ? `<a href="${esc(enlace)}">${esc(titulo)}</a>` : esc(titulo)}</h3>
      <p>${esc(desc)}</p><p class="stack">${esc(x.stack)}</p></article>`;
  }).join('');

  const competencias = Object.entries(d.skills).map(([g, items]) =>
    `<h4>${esc(g)}</h4><p class="chips">${items.map((i) => `<span>${esc(i)}</span>`).join('')}</p>`).join('');

  const formacion = d.education.map((e) => `
    <div class="ed"><h3>${esc(e.title)}</h3><p class="org">${esc(e.org)} · ${esc(e.period)}</p>
    <p class="stats">${(e.stats ?? []).map(esc).join(' · ')}</p></div>`).join('');

  const pubs = d.publications.map((x) =>
    `<li><a href="${esc(x.url)}">${esc(x.title[d.lang])}</a><br><span>${esc(x.venue)}, ${esc(x.year)} · ${esc(x.role[d.lang])}</span></li>`).join('');

  return `<!doctype html><html lang="${d.lang}"><head><meta charset="utf-8"><title>${esc(p.name)} — CV</title><style>
@font-face { font-family: Plex; font-weight: 400; src: url({{FUENTE_400}}); }
@font-face { font-family: Plex; font-weight: 600; src: url({{FUENTE_600}}); }
@font-face { font-family: Plex; font-weight: 700; src: url({{FUENTE_700}}); }
@page { size: letter; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: #fff; color-scheme: light; }
body { font-family: Plex, sans-serif; font-size: 8.6pt; line-height: 1.42; color: #1f2a37; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
a { color: inherit; text-decoration: none; }
header { display: grid; grid-template-columns: 1.35in 1fr; gap: 0.25in; align-items: center; padding: 0.32in 0.45in 0.28in;
  background: linear-gradient(160deg, #10284f 0%, #0d2142 55%, #061026 100%); color: #fff; border-bottom: 4px solid #d4a52a; }
header .logo { background: #fff; border-radius: 10px; padding: 6px; }
header .logo img { width: 100%; display: block; }
header h1 { font-size: 22pt; line-height: 1.05; letter-spacing: -0.3px; }
header .rol { color: #e6bc4a; font-weight: 600; font-size: 11pt; margin-top: 4px; }
header .sub { color: #c4d0e3; font-size: 9pt; margin-top: 2px; }
header .contacto { margin-top: 8px; font-size: 7.8pt; color: #dfe7f2; }
header .contacto i { font-style: normal; color: #d4a52a; margin: 0 5px; }
main { display: grid; grid-template-columns: 1fr 2.45in; }
.principal { padding: 0.22in 0.3in 0.3in 0.45in; }
.lateral { padding: 0.22in 0.4in 0.3in 0.22in; background: #f2f6f4; border-left: 1px solid #dde5e1; }
h2 { font-size: 9.6pt; text-transform: uppercase; letter-spacing: 1.2px; color: #0d2142; margin: 12px 0 6px; padding-bottom: 3px;
  border-bottom: 2px solid; border-image: linear-gradient(90deg, #0d2142 0 62%, #157a35 62% 88%, #d4a52a 88%) 1; }
h2:first-child { margin-top: 0; }
h3 { font-size: 9pt; color: #0d2142; }
h4 { font-size: 7.4pt; text-transform: uppercase; letter-spacing: 0.8px; color: #157a35; margin: 7px 0 3px; }
ul { padding-left: 12px; }
li { margin-bottom: 2px; }
.resumen { text-align: justify; }
.logros li::marker { color: #d4a52a; }
.exp { margin-bottom: 8px; }
.exp .cab, .exp .org { break-after: avoid; }
li { break-inside: avoid; }
.cab { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
.per { font-size: 7.6pt; color: #5a6676; white-space: nowrap; }
.org { color: #157a35; font-weight: 600; font-size: 7.9pt; }
.intro { margin: 2px 0 3px; color: #3a4655; }
.proy { margin-bottom: 6px; break-inside: avoid; }
.proy h3 a { color: #0d2142; border-bottom: 1px solid #d4a52a; }
.stack { font-size: 7.4pt; color: #5a6676; }
.chips span { display: inline-block; font-size: 7.3pt; padding: 1px 5px; margin: 0 3px 3px 0; border: 1px solid #c9d6cf; border-radius: 4px; background: #fff; }
.ed { margin-bottom: 6px; break-inside: avoid; }
.stats { font-size: 7.5pt; color: #3a4655; }
.pubs { list-style: none; padding: 0; }
.pubs li { margin-bottom: 5px; font-size: 7.9pt; }
.pubs a { font-weight: 600; color: #0d2142; }
.pubs span { color: #5a6676; font-size: 7.4pt; }
.lista { list-style: none; padding: 0; font-size: 7.8pt; }
.lista li { margin-bottom: 3px; }
</style></head><body>
<header>
  <div class="logo"><img src="{{LOGO}}" alt=""></div>
  <div>
    <h1>${esc(p.name)}</h1>
    <p class="rol">${esc(d.role)}</p>
    <p class="sub">${esc(d.subrole)} · ${esc(d.location)}</p>
    <p class="contacto">${contacto}</p>
  </div>
</header>
<main>
  <section class="principal">
    <h2>${t.perfil}</h2><p class="resumen">${esc(d.summary)}</p>
    <h2>${t.logros}</h2><ul class="logros">${d.achievements.map((a) => `<li><strong>${esc(a.title)}</strong> ${esc(a.text)}</li>`).join('')}</ul>
    <h2>${t.exp}</h2>${experiencia}
    <h2>${t.proy}</h2>${proyectos}
  </section>
  <aside class="lateral">
    <h2>${t.comp}</h2>${competencias}
    <h2>${t.form}</h2>${formacion}
    <h2>${t.pubs}</h2><ul class="pubs">${pubs}</ul>
    <p class="stats">${esc(d.talk.text)}</p>
    <h2>${t.otra}</h2><ul class="lista">${d.other.map((o) => `<li><strong>${esc(o.title)}</strong><br>${esc(o.org)} · ${esc(o.period)}</li>`).join('')}</ul>
    <h2>${t.certs}</h2><ul class="lista">${d.certs.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
    <h2>${t.idiomas}</h2><ul class="lista">${d.languages.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
  </aside>
</main>
</body></html>`;
}

/** Huella del HTML con diseño (sin las imágenes ni fuentes incrustadas). */
export function huellaDiseno(d: Cv, sitio: string): string {
  return createHash('sha256').update(htmlDiseno(d, sitio)).digest('hex');
}
