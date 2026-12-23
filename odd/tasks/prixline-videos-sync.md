# prixline-videos-sync

Feature: disparo manual de la sincronización de YouTube desde el CMS (botón) y
portada con 6 vídeos = 3 recientes publicados + 3 destacados elegidos por el
usuario.

## Specs

- **S1** — «revisemos como se dispara y para esto creemos un boton que la
  sincronizacion sea manual»: revisar el disparo actual (hoy: sólo CLI
  `node scripts/import-youtube.ts`, sin cron ni workflow en el repo) y añadir
  un botón visible en el CMS (`/keystatic/singleton/videos`) que dispare la
  sincronización contra el feed RSS del canal y persista el resultado. El
  disparo manual debe: (a) exigir sesión de admin (mismo gate authCore que
  `/api/keystatic`), (b) ser un único commit en `main` con
  `content/settings/videos.json` actualizado, (c) ante fallo de red/parseo no
  tocar el contenido y mostrar el error, (d) si faltan credenciales del
  servicio responder claro.
- **S2** — «son 6 videos que se muestra aqui»: la banda de la portada mantiene
  6 tarjetas (rejilla 3 columnas × 2 filas) cuando hay al menos 6 vídeos
  válidos.
- **S3** — «3 sea los recientes publicados»: las 3 primeras tarjetas (fila de
  arriba) son los 3 vídeos más recientes por `publishedAt`.
- **S4** — «3 que sea los elegidos por el usuario» y «los tres de abajo se
  muestran que son videos viejos pero importantes entonces son videos que deben
  ser seleccionados»: las 3 tarjetas siguientes (fila de abajo) son los vídeos
  destacados elegidos en el CMS, en orden de posición (`'1'`, `'2'`, `'3'`; el
  resto `'none'`). El campo por vídeo es `featuredPosition` (mismo patrón que
  `site/keystatic/posts.ts`). La sincronización debe preservar la selección
  por `videoId` y mantener los vídeos destacados aunque salgan de la ventana
  de los 12 más recientes del feed.
- **S5** — Reglas de selección y degradación: los vídeos ya mostrados en la
  fila de recientes no se duplican abajo; si hay menos de 3 destacados (o
  vacío), los huecos restantes se completan con los siguientes más recientes
  no mostrados (sin selección el resultado es el de hoy: los 6 más recientes);
  entradas inválidas se descartan.
- **S6** — Contrato de datos: `videos[]` gana `featuredPosition?: string`
  (`'none' | '1' | '2' | '3'`); `channelId`, `sourceUrl` y `fetchedAt` son
  calculados por la sincronización y quedan ocultos en el CMS
  (`fields.ignored()`), preservados al guardar. El CLI
  `scripts/import-youtube.ts` sigue funcionando y aplica la misma fusión.

## Tasks

- **T1** (S6, S4) — Módulo puro compartido `site/src/lib/youtubeFeed.ts`
  (parseo, builders, `mergeFeedVideos` que preserva `featuredPosition` y
  fija destacados fuera de la ventana) + `scripts/import-youtube.ts` como
  envoltorio + tests. — commit: `8c9a6355`
- **T2** (S2, S3, S4, S5) — `site/src/lib/homeVideos.ts` (selección 3
  recientes + 3 destacados con relleno) + `YoutubeChannel.astro` lo consume +
  tests. — commit: `59641b7e`
- **T3** (S4, S6) — `site/keystatic.config.ts` (campo `featuredPosition` por
  vídeo, metadatos técnicos con `fields.ignored()`) +
  `content/settings/videos.json` con `featuredPosition: "none"` + tests de
  schema. — commit: `59641b7e`
- **T4** (S1) — Endpoint `POST /api/youtube-sync` (gate en `adminGate.ts`,
  handler en `site/src/lib/youtubeSyncServer.ts`, commit en GitHub con
  `commitChanges`) + tests. — commit: `50a896a6`
- **T5** (S1) — Botón «Sincronizar vídeos ahora» inyectado por middleware en
  `/keystatic/singleton/videos` (`site/src/lib/cmsYoutubeSync.ts`) + tests.
  — commit: `50a896a6`
- **T6** (S1, S6) — Docs (`README.md`, `site/CMS-GUIA.md`, `site/env.example`)
  y verificación completa. — commit: `024acc44`

## Log

- **L1** — Petición original (verbatim):

  revisemos como se dispara y para esto creemos un boton que la sincronizacion sea manual
  2. observando la pagina debemos son 6 videos que se muestra aqui surge una idea que 3 sea los recientes publicados pero 3 que sea los elegidos por el usuario porque si vemos lo que se muestra
  [Image#2]
  los tres de abajo se muestran que son videos viejos pero importantes entonces son videos que deben ser seleccionados y los tres de arriba son videos recientes que se han publicado

- **L2** — Exploración: el disparo actual es sólo CLI (`scripts/import-youtube.ts`;
  no hay cron ni workflow en el repo; los commits `chore(autosync)` vienen de
  fuera). Admin escribe en GitHub vía `/api/keystatic/*` con
  `KEYSTATIC_GITHUB_SERVICE_TOKEN`; gate authCore en `site/src/middleware.ts` +
  `site/src/lib/adminGate.ts`. Patrón de destacados ya existente:
  `featuredPosition` en posts (`site/keystatic/posts.ts`,
  `site/src/lib/featured.ts`). Banda de portada:
  `site/src/components/YoutubeChannel.astro` (`slice(0, 6)`).

- **L3** — Slice 1 (base + docs): `8c9a6355` (T1: módulo compartido +
  script con fusión + 18 tests) y `024acc44` (T6 docs: README,
  content/README, CMS-GUIA, `pipeline:youtube`). Slice combinado >400
  líneas autoradas: el límite de slice se registra acá; los commits de
  T2-T3, T4-T5 y verificación van como slices separados.

- **L4** — Cierre y verificación: site tests 228/228, scripts tests 143/143,
  `astro check` 0 errores, `astro build` OK (304 páginas), HTML de portada con
  6 tarjetas (3 recientes + 3 relleno mientras no haya destacados), ruta
  `/api/youtube-sync` presente en `.vercel/output` (functions/_render.func).
  Fix durante verificación: import relativo de `site/src/pages/api/youtube-sync.ts`
  (`../../lib/...`) que `astro check` detectó. Slices: 8c9a6355+024acc44
  (base+docs), 59641b7e (portada+CMS), 50a896a6 (sync+botón); cada uno es
  revisable por separado (el conjunto supera ~400 líneas: elegir forma de
  entrega al publicar).

- **L5** — Follow-up pedido por el usuario: `site.json → live.channelId`
  (editable en el CMS: Ajustes del sitio → Datos del sitio) pasa a ser la
  fuente única del canal para el sync; si falta o es inválido, cae al
  `channelId` guardado en `videos.json`. El endpoint escribe luego ambos en
  `videos.json` (channelId + sourceUrl). Test nuevo en
  `youtubeSyncServer.test.mjs` (site manda sobre videos). Suite site 229/229.
