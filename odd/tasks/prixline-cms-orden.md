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
