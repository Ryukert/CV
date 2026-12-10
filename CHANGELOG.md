# Cambios

Registro de versiones del CV en línea. Se sigue [versionado semántico](https://semver.org/lang/es/):

- **Mayor** (2.0.0): cambia la tecnología del sitio o se quitan secciones o datos de la página, del
  PDF o de la API JSON (`/api/cv.json`), de modo que algo que dependía de ellos deja de funcionar.
- **Menor** (2.1.0): secciones, funciones o cambios visibles nuevos.
- **Parche** (2.1.1): correcciones, rendimiento, seguridad y documentación, sin cambios visibles.

Cada versión tiene su rama (`release/v2.4.0`) y su etiqueta anotada (`v2.4.0`) en git, y se
publica desde la rama `main`. El proceso está en `README.md`, sección «Ramas y versiones». Las
versiones 1.0.0 a 2.3.0 se etiquetaron después, sobre los commits de `main` que las publicaron.

## [Sin publicar]

## [4.4.0] · 10 de diciembre de 2026

Revisión semanal de los enlaces externos del CV, con aviso en un issue.

### Agregado

- **Revisión semanal de enlaces** (`herramientas/enlaces.ts`, `.github/workflows/enlaces.yml`):
  cada lunes, y cuando cambian los datos, comprueba que los 15 enlaces externos del CV (demos,
  repositorios, publicaciones, ORCID, GitHub) abran. Si uno se rompe, o si un demo pide iniciar
  sesión en Vercel, abre el issue «Enlaces rotos en el CV», y lo cierra cuando todo vuelve a abrir.
  Reintenta una vez antes de avisar, y el bloqueo anti-bots de LinkedIn no cuenta como enlace roto.
  También se corre a mano con `npm run enlaces`.
- 11 pruebas nuevas de la revisión, con un servidor falso, sin salir a internet (141 en total).

## [4.3.0] · 10 de diciembre de 2026

Publicaciones en los datos estructurados y analítica de visitas sin cookies.

### Agregado

- **Publicaciones en los datos estructurados**: el JSON-LD pasa a un `@graph` con la persona y los tres
  artículos como `ScholarlyArticle` (autores en orden con la persona enlazada, año, Revista Vínculos,
  volumen y número), para buscadores y Google Scholar. La persona lleva `worksFor` (IEPC Guerrero).
- **Analítica de visitas sin cookies** (Vercel Web Analytics): solo en producción y con
  `ANALITICA=on`; cómo activarla en `DEPLOY.md`. La CSP y Trusted Types no cambian.
- Pruebas: los artículos en el JSON-LD, el script de analítica con nonce cuando está activa y que
  sin activar no se carga (130 + 39).

## [4.2.0] · 10 de diciembre de 2026

CV con diseño generado desde los datos, perfiles en el sitio, último sismo real y accesibilidad 100.

### Agregado

- **Último sismo real registrado por la red** en el monitor: magnitud, lugar, fecha y la PGA de la
  estación que más lo sintió, en gal, con enlace a su ficha en el Ecosistema (hoy: M 3.8 Ocotillo,
  3 dic 2026, CICR1 registró 0.90 gal). Solo sismos reales (`ejemplo = false`).
- **Menú «CV por perfil»** en el encabezado: descarga el CV de IoT/embebidos/señales o el de
  desarrollo web y geoespacial, en el idioma de la página. Funciona sin JavaScript.

### Cambiado

- **CV con diseño generado desde los datos** (`lib/pdf-diseno.ts`, `npm run pdf:diseno`): el anterior
  estaba hecho a mano y se había quedado atrás (sin IEPC ni UABC, años viejos de las publicaciones).
  Encabezado con el logotipo y la paleta, 2 páginas carta; una prueba avisa si queda atrasado.
- **Titulación**: «titulado en 2026» en lugar de «prevista para noviembre de 2026» (resumen,
  formación y todos los PDF).

### Corregido

- **Accesibilidad 100 en Lighthouse** (antes 95): los grupos de competencias pasan de h4 a h3 (no se
  saltan niveles) y el enlace del pie dentro del texto se subraya. Rendimiento, buenas prácticas y
  SEO también en 100 (celular, LCP 1.1 s, CLS 0.004).
- Pruebas: títulos sin saltos de nivel, ningún bloque dentro de un párrafo, PDF con diseño y
  perfiles al día, y la elección del último sismo (126 + 38).

## [4.1.0] · 10 de diciembre de 2026

Monitor SHM con la señal real del sensor CICR1.

### Agregado

- **Monitor SHM con la señal real** del acelerómetro P-Alert de la estación CICR1 (Colegio de
  Ingenieros Civiles de Playas de Rosarito, red UABC), la misma que muestra el Ecosistema de riesgo
  sísmico de Tijuana: forma de onda del eje con más energía, FFT, frecuencia dominante y RMS en gal,
  renovados cada segundo. Si el sensor no responde, vuelve a la simulación y lo dice.
- **`/api/senal`**: el servidor del CV pide la señal al receptor de la Raspberry y entrega las
  últimas 512 muestras de cada eje en gal. Toma la dirección del túnel de la configuración publicada
  del Ecosistema, solo acepta túneles de `trycloudflare.com` y Vercel guarda la respuesta 1 s (la
  Raspberry recibe a lo más una petición por segundo). La CSP no cambia.
- Pruebas: `/api/senal` contra un receptor falso (512 muestras por eje, conversión de g a gal,
  caché de 1 s, sin la dirección del receptor, sin parámetros que cambien la dirección) y, en el
  navegador, que sin sensor el monitor diga que es una simulación (111 + 38).

## [4.0.0] · 10 de diciembre de 2026

Perfiles por tipo de vacante y proyectos con capturas. Es versión mayor porque seis proyectos
salen de la página, de `/api/cv.json` y del PDF sencillo: lo que dependiera de ellos deja de
encontrarlos.

### Agregado

- **Perfiles por tipo de vacante** (`datos/perfiles.json`, `npm run pdf:perfiles`): dos CV en PDF,
  en español e inglés, listos para postularse:
  - **IoT, sistemas embebidos y procesamiento de señales**: la investigación SHM-IoT primero,
    competencias de hardware y señales al frente, proyectos de sensores (incluye los archivados de
    telemetría y simulación).
  - **Desarrollo web y software geoespacial**: encabezado y resumen de desarrollador web, IEPC y
    UABC primero, competencias web al frente, proyectos web y geoespaciales.
  Cada perfil solo elige y ordena datos reales del CV; las pruebas lo comprueban.
- **Capturas de los proyectos** con sitio publicado (Ecosistema de Tijuana, Infraestructura Verde,
  Predictor de mortero, red FCITEC-UABC y el juego educativo), 23–35 KB cada una, con carga diferida;
  `npm run capturas` las rehace. Enlace «Ver en vivo» cuando el principal es el repositorio.

### Cambiado

- **Proyectos en la web: de 14 a 8**, los más fuertes. Pasan al archivo (fuera de la página, la API
  y el PDF sencillo, disponibles para los perfiles): lista de asistencia, Trading Fusion Pro,
  simulador de red SHM-IoT, CRM de joyería, dashboard de sensores sobre Supabase y APIs de
  telemetría ESP32.
- En los PDF, el nombre de cada proyecto enlaza a su sitio en vivo si lo tiene.

## [3.2.1] · 6 de diciembre de 2026

### Corregido
- Enlaces a repositorios que pasaron a ser privados: el dashboard de Supabase apunta a su versión
  vigente y se quitan los de las APIs de telemetría, la app de trading y el CRM de joyería.
  Incluye los cuatro PDF.

## [3.2.0] · 25 de noviembre de 2026

Contenido mejorado: experiencia profesional completa, resumen y correcciones.

### Agregado

- **Experiencia profesional** (antes «Experiencia en investigación y desarrollo», con una sola
  entrada): ahora son tres, de la más reciente a la más antigua:
  - **Desarrollador web** en el IEPC Guerrero (oct 2026 – actualidad): micrositio bilingüe
    «Guerrero en el extranjero» y soporte de equipos, red y usuarios.
  - **Desarrollador de software geoespacial** en colaboración con la FCITEC de la UABC
    (may 2026 – actualidad): Ecosistema de riesgo sísmico de Tijuana, Infraestructura Verde BC y el
    panel de la red FCITEC-UABC.
  - **Investigador y desarrollador principal** del sistema SHM-IoT (UAGro), sin cambios.
- Logotipo de CSS (la experiencia en el IEPC lo usa).

### Cambiado

- **Resumen** más corto y con el trabajo actual (IEPC Guerrero y colaboración con la UABC).
- Primer **logro**: sin «a una fracción del costo» (no había cifra); ahora dice que se validó en
  cinco entornos de campo y que es la base de la tesis y del artículo como autor principal.
- Formación: ya no repite «Plan de estudios concluido».
- PDF: los proyectos de la UABC salen de la lista de proyectos porque ya están en la experiencia;
  sigue en 3 páginas.

### Corregido

- **Año de las publicaciones**: las tres son del Vol. 22 de 2025 de la Revista Vínculos (el
  artículo como autor principal decía 2026). Se verificó en la página de cada artículo.

## [3.1.0] · 25 de noviembre de 2026

Imagen para compartir con el logotipo nuevo.

### Cambiado

- **Imagen para compartir** (`og.jpg`, la que muestran LinkedIn, WhatsApp, X, etc.): rehecha con
  el logotipo nuevo a la izquierda y, sobre el azul marino con retícula, el nombre, el cargo en
  dorado, la especialidad, las cinco áreas de enfoque y la dirección del sitio; abajo, la línea
  azul-verde-dorada del logotipo. 1200×630, 128 KB.
- `herramientas/og.mjs` la genera con Chrome desde el logotipo, la fuente del sitio y
  `datos/es.json`: si cambia el cargo, basta con volver a correrlo.
- Prueba: `og.jpg` es un JPEG de 1200×630 de menos de 300 KB.

## [3.0.0] · 25 de noviembre de 2026

Hallazgos del pentest del 25 de noviembre de 2026 (0 críticos, 0 altos, 0 medios). Es versión
mayor porque /api/cv.json deja de incluir profile.phone: lo que leyera ese dato deja de encontrarlo.

### Seguridad

- **Trusted Types** en la CSP (`require-trusted-types-for 'script'`): el navegador rechaza meter
  HTML con `innerHTML` o URLs de script sin pasar por una política con nombre. Solo existen la de
  Next.js y `cv` (`components/ArrancarCv.tsx`), que únicamente acepta scripts propios de `/assets/`.
- `Permissions-Policy`: `browsing-topics=()` en lugar de `interest-cohort=()` (FLoC, abandonado).
- **Monitor de disponibilidad** (`.github/workflows/monitor.yml`): cada 30 minutos revisa
  `/health`, la página en los dos idiomas y el PDF; si fallan, GitHub avisa por correo.

### Quitado

- El **teléfono** ya no aparece en la página ni en `/api/cv.json` (los bots lo recolectan para
  spam); sigue en el PDF y en los datos.

### Pruebas

- Trusted Types bloquea de verdad `innerHTML` y `src` de script sin política; la CSP lo exige;
  `Permissions-Policy` correcta; el teléfono no está en la página ni en la API (96 + 37 pruebas).

## [2.4.0] · 24 de noviembre de 2026

Íconos rediseñados y versiones del proyecto.

### Agregado

- **Versiones**: etiquetas `v1.0.0` a `v2.4.0` y ramas `release/…` para cada publicación; la
  versión se ve en el pie de la página y en `/health`.

### Cambiado

- Juego de íconos propio con un solo estilo (cuadrícula de 24 px, trazo de 1.75, puntas
  redondeadas). Cada tecnología sin logotipo tiene ahora su ícono: espectro (FFT), curva (PSD/Welch),
  filtro, gráfica (Matplotlib, Recharts), red neuronal (Machine Learning), embudo (selección de
  atributos), sensor con ejes (MEMS), bus (I2C, SPI, UART), polígono (GeoJSON), llave (SSH),
  engranaje (systemd), ventana (CustomTkinter), «≈» (RapidFuzz). Antes 21 etiquetas compartían 4
  íconos y tres solo tenían un punto.
- GitHub y ORCID con su logotipo oficial (Simple Icons); el de ORCID era un dibujo aproximado.
- Íconos de contacto y de áreas de enfoque redibujados.
- Favicon nuevo: monograma «MA» (M blanca, A verde, órbita dorada) como el logotipo; los PNG
  (`apple-touch-icon.png`, `icon-512.png`) se regeneraron desde él: aún tenían el azul anterior.
- Prueba: ninguna tecnología se queda con el ícono genérico.

## [2.3.0] · 24 de noviembre de 2026

Diseño tecnológico: el CV como instrumento de medición.

### Agregado

- **Monitor SHM en vivo** en el encabezado (`public/assets/monitor.js`, 3.2 KB comprimido, sin
  bibliotecas): simula un acelerómetro a 200 Hz con tres modos de vibración, ruido y eventos que
  decaen; calcula en el navegador la FFT de 512 puntos (ventana de Hann) y muestra la forma de
  onda, el espectro hasta 30 Hz, la frecuencia dominante (interpolación parabólica), el RMS y el
  estado. Botón para pausar; se detiene solo cuando no se ve.
- Atajo de teclado: `/` o `Ctrl+K` lleva al buscador.

### Cambiado

- Encabezado con retícula de osciloscopio; títulos de sección numerados («01 // …»); fechas,
  tecnologías y etiquetas en monoespaciada; tarjetas de vidrio con un brillo dorado que sigue al
  cursor; las secciones aparecen al llegar a ellas.
- Mejora progresiva: sin JavaScript el monitor no aparece y todo se ve completo; con «reducir
  movimiento» el monitor arranca en pausa y nada se anima. Al imprimir, todo visible y sin efectos.
- 8 pruebas nuevas en navegador (monitor, FFT, pausa, aparición, atajo, «reducir movimiento»).

### Corregido

- Al cambiar de tema, la barra del navegador usaba los colores anteriores a la paleta.

## [2.2.2] · 24 de noviembre de 2026

Revisión previa a producción (ship-gate).

### Corregido

- `app/error.tsx`: si una página falla al generarse, se ve un mensaje propio (español e inglés)
  con enlaces al PDF, sin mostrar el error interno.
- Pruebas en navegador: `puppeteer-core` 24.43.1 → 25.16.0; `npm audit` pasa de 3 dependencias
  vulnerables (basic-ftp, extract-zip, zod; solo en las pruebas, no en el sitio) a 0.
- Se borra `tests/humo.php`, que había quedado de la versión en PHP.
- `.gitignore` incluye `.env*`.
- `DEPLOY.md` explica cómo volver a la versión anterior (Instant Rollback de Vercel y `git revert`).

## [2.2.1] · 24 de noviembre de 2026

HTML más ligero: íconos en un sprite SVG.

### Cambiado

- Los trazos de los íconos (logotipos de tecnologías, contacto, áreas de enfoque y genéricos) pasan
  a `public/assets/iconos.svg`; la página solo los referencia con `<use href>`. Antes cada trazo
  iba en el HTML y otra vez en los datos internos de React.
- HTML de la página: de 368 KB a 125 KB (comprimido, de 106 KB a 22 KB). El sprite pesa 67 KB y
  el navegador lo guarda un año (cambia de URL si cambia).
- `herramientas/iconos.mjs` genera el sprite y `lib/iconos.ts` (solo nombres, colores e ids).
- Pruebas: cada ícono usa un símbolo que existe en el sprite y el HTML no pasa de 180 KB.

## [2.2.0] · 24 de noviembre de 2026

Distribución del sitio y de la información.

### Cambiado

- Contenedor de 1140 px (antes 900) con cuadrículas que se acomodan solas al ancho de la pantalla.
- Encabezado en dos columnas: datos de contacto y, a la derecha, las **áreas de enfoque** del
  logotipo (IoT, DSP, desarrollo de software, IA, analítica de datos).
- **Acerca de mí** con el resumen y una ficha de idiomas al lado.
- **Logros** en tarjetas; los tres **grupos de la experiencia** lado a lado.
- **Proyectos** en tres columnas; **competencias** en tarjetas por grupo, en dos columnas.
- **Formación** junto a **Otra experiencia** y **Certificaciones**.
- En el celular y al imprimir todo vuelve a una columna. En escritorio la página pasa de 7,550 a
  6,553 px de alto.

## [2.1.0] · 24 de noviembre de 2026

Fondo y paleta del logotipo.

### Agregado

- El logotipo «MA» va de fondo en todo el sitio, fijo y atenuado (`fondo.webp`, 117 KB; en el
  celular `fondo-movil.webp`, 57 KB). El blanco de la imagen se hizo transparente para que sirva
  también en el tema oscuro. El original está en `img/fondo-original.png`.

### Cambiado

- Paleta del logotipo en todo el sitio: azul marino `#0d2142`, verde `#157a35` (enlaces, botones,
  sección activa) y dorado `#d4a52a` (cargo, línea del encabezado, proyecto destacado). Los títulos
  de sección llevan la línea azul-verde-dorado del logotipo. Tema oscuro con los mismos tonos.
- Favicon y color de la barra del navegador con la nueva paleta.
- Prueba: la huella `?v=` con que el CSS pide el fondo debe ser la del archivo actual.

## [2.0.0] · 24 de noviembre de 2026

Migración a Next.js + React, estilo portafolio y CV depurado. Es versión mayor porque cambia la
tecnología del sitio y se quitan secciones (Áreas, asignaturas, métricas) de la página, del PDF y
de la API JSON.

### Migración de PHP a Next.js + React (TypeScript)

- El sitio pasa de PHP (runtime de la comunidad `vercel-php`) a **Next.js 16 y React 19** con
  TypeScript, con soporte oficial de Vercel.
- Los datos pasan de `src/data.php` a `datos/compartido.json`, `datos/es.json` y `datos/en.json`.
- **CSP estricta con nonce** por respuesta (`proxy.ts`): sin `unsafe-inline` aunque Next.js necesita
  scripts en línea. Solo GET/HEAD (405 lo demás) y los mismos encabezados de seguridad.
- Las funciones con JavaScript (`cv.js`) se cargan después de que React hidrata la página.
- La generación del PDF (`npm run pdf`), los íconos y las pruebas pasan a Node/TypeScript; GitHub
  Actions compila con Next.js. Ya no hay PHP en el repositorio.
- Mismas rutas y URL: `/`, `/en`, `/api/cv.json`, `/health`, `/sitemap.xml`, `/robots.txt`, `/assets/…`.
- Competencias: TypeScript y Next.js.

### Estilo portafolio y todos los repos de GitHub

- **Competencias con logotipo** de cada tecnología (Simple Icons, CC0, servidos por el sitio); las
  que no tienen logo llevan un ícono por tipo (señales, IA, hardware, datos, APIs, terminal).
- **Proyectos con fecha** (mes de inicio según GitHub) y su fila de tecnologías con ícono; se ordenan
  del más reciente al más antiguo, con el SHM-IoT destacado primero.
- La experiencia muestra las tecnologías que usa.
- Sección **Acerca de mí** con los idiomas y su nivel (salen de Formación).
- **Pie** con el menú de secciones y botones de GitHub, LinkedIn, ORCID y correo.
- Proyectos nuevos: **Predictor de mortero calibrado**, **SysReview PRISMA** y **Simulador de red
  SHM-IoT**. La red SHM georreferenciada se describe con lo que hace hoy (9 planteles en Tijuana,
  32 edificios en Guerrero, STA/LTA).

### Depuración del contenido

- Fuera la sección **Áreas de la computación** y las **listas de asignaturas** de Formación (las 69
  asignaturas aparecían dos veces). En Formación quedan el título, el promedio y la nota.
- Fuera las **métricas** (200 Hz, 4, 5, 3): repetían los logros clave y el resumen.
- Competencias: fuera las genéricas que no son herramientas o ya estaban cubiertas (Big Data, Deep
  Learning, Visión artificial, Series temporales, RMS y SQL; queda PostgreSQL).
- El PDF sencillo pasa de 3 páginas llenas a 2½ (90 KB).

## [1.4.0] · 13 de noviembre de 2026

Logros clave y PDF al día.

- Sección **Logros clave** en la web (estaba solo en el PDF), con un quinto logro: la plataforma
  web de riesgo sísmico (5 ciudades, 370 establecimientos CLUES, 152 pruebas automáticas).
- El **PDF sencillo** (`cv-es.pdf`, `cv-en.pdf`) ahora se genera desde `data.php` con RenderCV:
  incluye los proyectos nuevos, las competencias de web y mapas, los logros y las asignaturas;
  3 páginas.
- Prueba que falla si el PDF quedó atrasado respecto a los datos (huella en `assets/cv-pdf.json`).

## [1.3.0] · 13 de noviembre de 2026

Funciones con JavaScript y sin foto.

### Funciones con JavaScript

- **Buscador en el CV** y **filtro por competencia**: marcan dónde aparece un término y atenúan lo
  demás; la búsqueda queda en la dirección (`?q=python`) para compartirla.
- **Tema claro/oscuro** manual, recordado en el navegador y sin parpadeo.
- **Copiar correo** y **Compartir**.
- Sin JavaScript la página queda completa (los controles nuevos no aparecen).
- Pruebas en navegador (`tests/navegador`, 29) en GitHub Actions.

### Sin foto

- Se quita la foto de la página, de los datos estructurados y de la API, y sus archivos del sitio.
- La imagen para compartir en redes (`og.jpg`) se rehízo sin foto y va versionada para que las
  redes tomen la nueva.
- En los PDF con diseño, la foto se cambió por un círculo con las iniciales «MA»; el texto no cambió
  (pasan de 295 KB a 51 KB).

## [1.2.1] · 13 de noviembre de 2026

### Corregido

- La URL canónica, el sitemap y Open Graph usan siempre <https://cv-coral-pi.vercel.app> (o
  `SITE_URL`, para un dominio propio), con https, aunque la petición diga otra cosa.

## [1.2.0] · 13 de noviembre de 2026

Contenido, rendimiento, seguridad, pruebas y PDFs por vacante.

### Contenido

- Dos proyectos nuevos: **Ecosistema de riesgo sísmico de Tijuana** e **Infraestructura Verde · Baja
  California**, con enlace a sus sitios publicados (los repositorios son privados).
- Pasan a la web datos que solo estaban en el PDF: TOEFL ITP 470 (2025), las herramientas de
  procesamiento de archivos TXT/CSV/JSON/JSONL y Firebase.
- Competencias: grupo «Web y mapas» (Leaflet, GeoJSON, OpenStreetMap, PWA, pruebas en navegador),
  Node.js, Preact, Vercel Functions y GitHub Actions.
- El resumen menciona el desarrollo web geoespacial; el pie dice la fecha de la última actualización.

### Rendimiento y accesibilidad

- Fuente IBM Plex Sans servida por el sitio (antes, Google Fonts): sin esperar a otro servidor.
- Foto en WebP de 150 y 300 px (5 KB en lugar de 38 KB).
- CSS, JS, foto y PDF versionados por contenido (`?v=hash`): se acabó cambiar `?v=2` a mano.
- Enlaces y botones de al menos 44 px de alto; letras de al menos 12 px.
- El botón de idioma declara `lang` y `hreflang`; la sección activa usa `aria-current="location"`.
- Los botones de PDF dicen su peso. Al imprimir, las publicaciones muestran su dirección.
- Faltaba el espacio entre la barra de secciones y el contenido.
- Se enlazan el favicon y el ícono de Apple (existían, pero la página no los usaba).

### Seguridad y operación

- `vercel.json` mezclaba `routes` con `headers`, que Vercel rechaza: ahora usa `rewrites`.
- CSP estricta sin `unsafe-inline` (el script de la barra pasa a `assets/nav.js`), `X-Frame-Options`,
  `Permissions-Policy` y `Cross-Origin-Opener-Policy`.
- La URL canónica, el sitemap y Open Graph ya no dependen del encabezado `Host`.
- Solo GET y HEAD; lo demás responde 405. El 404 lleva `noindex`.
- `/health` ya no anuncia la versión de PHP. El sitemap usa la fecha real de actualización.
- HTML y JSON: un día en la CDN con `stale-while-revalidate` (casi sin arranques en frío).
- JSON-LD con la URL del CV (antes, la de GitHub), `knowsAbout` y afiliación; Open Graph con
  medidas y texto alternativo; `rel="me"` en GitHub, LinkedIn y ORCID.
- Pruebas de humo (50) en GitHub Actions en cada push.
- `herramientas/rendercv.php`: exporta el CV a RenderCV para generar PDFs adaptados a cada vacante.

## [1.1.0] · 30 de octubre de 2026

- Mejora el contenido y el diseño del CV.
- Agrega los proyectos de GitHub y mejora los logros de la experiencia.

## [1.0.0] · 2 de septiembre de 2026

- Primera versión publicada: CV bilingüe (español e inglés) en PHP sobre Vercel, con el CV en PDF.
