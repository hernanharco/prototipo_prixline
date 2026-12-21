# Prixline — CMS ordenado por partes (parte 1: cabecera, hero, banda de datos)

Objetivo: recorrer la web de arriba hacia abajo y que cada pieza visible tenga
un lugar claro en el CMS. Parte 1 = cabecera + hero + banda de datos (trust)
de la portada.

## Specs

- **S1** — La marca de cabecera/pie sale de `content/settings/site.json` →
  `name` (`Datos del sitio → Nombre del sitio (cabecera y pie)`). Se elimina
  el `wordmark` duplicado de `nav` (schema, `nav.json`, seed y tests): un solo
  lugar para la marca.
- **S2** — Etiquetas y descripciones de `site`, `nav`, `home` explican en
  español dónde aparece cada campo (hero, banda de datos, menú, pie) y marcan
  qué es calculado (números de trust) o técnico (origen, channelId).
- **S3** — Sidebar del CMS en orden visual dentro de `Ajustes del sitio`:
  `nav`, `home`, `site`, `seo`, `social`, `videos`; el singleton `home` se
  llama `Portada (Home)`. La guía del Panel usa el mismo orden y nombres.
- **S4** — `site/CMS-GUIA.md`: mapa web → CMS de la parte 1 + índice de las
  partes siguientes.
- **S5** — Tests y build en verde; el HTML construido sigue mostrando la marca
  "Prixline" en cabecera/pie.

## Tasks

- T1. Documento + cambios en `Header/Footer` (site.name), `nav.json`, schema
- T2. Descripciones/labels de `site`/`nav`/`home` + orden sidebar
- T3. Guía `site/CMS-GUIA.md` + guía del Panel
- T4. Tests + build + commit + push

## Log

- **L1** — Usuario: "comencemos con esta parte [captura portada: header, hero, banda de datos] y este debe ser el primer punto a ver después del panel en el CMS… lo que vemos en la imagen desde el CMS donde se cambia y si no lo tenemos se debe crear".
- **L2** — Auditoría: header (nav.json), hero (home.hero + site.tagline) y trust (home.sections.trust + números calculados) ya existían; `site.name` estaba muerto y el header usaba `nav.wordmark` duplicado. Corregido.
- **L3** — Verificación: root 139/139, site 99/99, `astro check` 0 errores/0 warnings/2 hints, `tsc` 0, `astro build` Complete; HTML construido: wordmark de cabecera = `Prixline` (site.name), tagline en hero, banda trust 2012/813/11.
- **L4** — Feedback del usuario (captura de `/keystatic/singleton/nav`): la marca no aparecía en Navegación (se había movido a Datos del sitio) y faltaba botón para volver a la web + UI móvil. Fix: la marca vuelve a `nav.wordmark` (`Marca del sitio (cabecera y pie)`), Header/Footer la leen de ahí; se elimina `name` de `site.json`/schema/seed (muerto). Descripción de `items` aclara que la fila se toca para editar y se arrastra para ordenar. Se agrega botón flotante `← Volver a la web` (abre `/` en pestaña nueva) en todas las pantallas de `/keystatic` y reglas `@media (max-width: 720px)` para el panel (stats 2 columnas, guía 1 columna, botón compacto). Tests site 101/101.
- **L5** — Estandarización pedida por el usuario (captura de `singleton/home` y `#`): (a) `linkObject.href` pasa de texto libre a **desplegable `Adónde lleva`** con `site/keystatic/linkTargets.ts` (secciones de portada `#migracion|#cursos|#practicas|#comunidad` + páginas `/`, `/cursos/`, `/articulos/`, `/practicas/`, `/contacto/`); `nav.json` normaliza anclas a `#…` y `Header.astro` las prefija con `/` vía `site/src/lib/links.ts` (`homeAnchorHref`, test). (b) Fuera jargon del CMS: se quitaron 146 notas `Clave [...]` de descripciones (config + posts/courses/pages), etiquetas de Home en castellano estándar (`Portada`, `Cabecera de la portada`, `Título principal`, `Título de la sección`, `Texto pequeño superior`, `Texto antes del usuario de YouTube`, opciones de orden sin ids ingleses `(trust)`/`(latest)`…), métricas `(automático)`. (c) `Portada (Home)` → `Portada` en sidebar/guía. Tests: site 107/107 (nuevos `links.test.mjs`, `linkTargets.test.mjs`), root 139/139, check 0, tsc 0.
- **L6** — Separación de la portada en entradas CMS propias (pedido del usuario: las secciones se veían todas juntas y `Orden de las secciones` mostraba `Item 1..6` sin nombres). `home.json` ahora es sólo la **Cabecera de la portada** (hero plano: eyebrow, heading, subcopy, primaryCta, secondaryCta). Nuevos singletons/JSON por sección: `home-trust` (orden 1), `home-latest` (2), `home-courses` (3), `home-youtube` (4), `home-practices` (5), `home-community` (6), cada uno con `enabled` ("Mostrar en la portada") y `order` ("Posición en la portada"); se eliminó `sectionOrder`/`sections` y la lista de Item N. Sidebar: grupo **Portada** con las 7 entradas, **Contenido**, **Ajustes del sitio** (`nav`, `site`, `seo`, `social`, `videos`); `social` renombrado "Redes y canales" para no chocar con la sección Comunidad. Esquemas movidos a `site/keystatic/home.ts` + `shared.ts` (`keystatic.config.ts` 512→~280 líneas). Componentes leen su JSON propio; `index.astro` ordena por `order` y filtra `enabled`. Seed `cms-coverage.ts` siembra los 9 settings. Tests root 139/139, site 107/107, check 0, tsc 0.
- **L7** — Usuario no encontraba destino "YouTube" al agregar ítem al menú: el desplegable se alimenta de `site/keystatic/linkTargets.ts` (lista curada) y la banda de YouTube no tenía ancla. Fix: `id="youtube"` en `YoutubeChannel.astro` + opción `{ value:'#youtube', label:'Portada → Banda de YouTube' }` en `LINK_TARGETS` (test RED→GREEN en `linkTargets.test.mjs`). El menú vive en `content/settings/nav.json` `items[]` (label + href) y se renderiza en `Header.astro` (anclas prefijadas `/#…`).

- **L8** — Pedido del usuario (1) elegir a gusto los artículos de «Últimos artículos» y (2) cómo crear/modificar artículo. Cambios: (a) posts schema gana `featured` (checkbox `Mostrar en Últimos artículos (portada)`) y `featuredOrder` (integer `Posición en Últimos artículos`), opcionales en `content.config.ts`; `site/src/lib/featured.ts` (`selectLatestPosts`) usa marcados con orden/fecha si hay, si no los 6 más recientes por fecha (tests nuevos 3); `index.astro` lo usa. (b) `rawHtmlContent` ahora es editable: `parse` devuelve el cuerpo desde `extra.content` (antes `null` — guardar un post fallaba), `Input` es un textarea controlado “Cuerpo del contenido (HTML)” con ayuda, `serialize` devuelve bytes; test nuevo 5. Aplica a posts/courses/pages. Docs `content/README.md`, `site/CMS-GUIA.md`. Suites site 116/116, root 139/139, smoke reader OK, check 0, tsc 0.
- **L9** — Crear artículo: `id`, `sourceUrl`, `originUrl` pasan a opcionales en Keystatic (`posts.ts`), Astro (`content.config.ts`) y smoke (`verify-content-reader.mjs` los valida sólo si están); antes exigían datos de WordPress y bloqueaban un artículo nuevo. Test `site/src/lib/postsNewEntry.test.mjs` (RED→GREEN, 3). `slug` sigue obligatorio. Suites site 119/119, root 139/139, smoke OK, check 0, tsc 0.
- **L10** — Formulario de artículo limpio (feedback: demasiados campos de migración al crear un post): `posts.ts` ahora muestra sólo autoría — Título, Slug (URL), Fecha, Categorías (`fields.multiselect` con las 8 `CLEAN_CATEGORIES`), Extracto, Miniatura, `Destacar en Últimos artículos (portada)` (un solo `fields.select`: none / 1º..6º, en reemplazo de featured+featuredOrder) y `Cuerpo del contenido (HTML)`. Metadatos WordPress ocultos con `fields.ignored()` (`id`, `sourceUrl`, `originUrl`, `originCategories`, `videoId`, `thumbnailAlt`): no se muestran, se preservan intactos al guardar, y un post nuevo los omite. `featured.ts` lee `featuredPosition` ('1'..'6', fallback fecha); `content.config.ts` `originCategories`/`featuredPosition` opcionales; smoke con guards para metadatos ausentes. Tests site 126/126 (featured + postsNewEntry reescritos), root 139/139, reader smoke OK 813/302/2, check 0, tsc 0, keystatic-save OK.
- **L11** — Editor visual del cuerpo (pedido: editar como se ve en la web, no HTML; link de YouTube bien presentado): `site/src/lib/richText.ts` puro (`youtubeEmbedUrl`/`youtubeEmbedHtml`/`plainTextToParagraphHtml`, tests 8) + `site/keystatic/rawHtmlEditor.ts` (React contenteditable con barra: Párrafo, H2, H3, B, I, listas, Enlace, Imagen, YouTube, Cita; botón HTML alterna fuente; pegado normalizado a párrafos; range guardado para prompts) y `rawHtmlContent.Input` lo monta; estilos `.prx-editor*` en `cmsPalette.ts` replicando la prosa. El HTML guardado sigue siendo el mismo (sanitizer intacto). Docs actualizadas. Site tests 132/132, root 139/139, check 0, tsc 0.
