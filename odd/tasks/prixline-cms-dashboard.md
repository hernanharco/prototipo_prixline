# Prixline — Panel del CMS informativo + revisión de secciones

Objetivo: el dashboard de `/keystatic` (Panel) deja de ser tarjetas vacías:
muestra estado de conexión con GitHub, conteos reales, último commit y guía
de secciones. Además se revisa el error de colecciones y las etiquetas.

## Specs

- **S1** — `GET /api/keystatic/summary` (detrás del gate authCore y del token
  server-side) devuelve 200 JSON `{repo, branch, counts, lastCommit}` con
  conteos reales desde el árbol de GitHub: `posts` (`content/posts/*.md`),
  `courses`, `pages`, `settings` (`content/settings/*.json`), `media`
  (`site/public/media/uploads/**`) y el último commit de la rama
  (`message`, `date`, `sha`). Sin token → 503; error GitHub → 502.
- **S2** — El HTML de `/keystatic` (200 text/html) recibe, además de la hoja de
  paleta, un panel inyectado (`cmsDashboard.ts`, idempotente) que sólo se
  muestra en la ruta del Panel (`/keystatic` o `/keystatic/`, SPA-aware):
  estado "Conexión con GitHub OK" / "Sin conexión" con el motivo exacto
  (incluye instrucción si falta `KEYSTATIC_GITHUB_SERVICE_TOKEN`), tarjetas
  con conteos vivos, último cambio y guía enlazada de las 9 secciones
  (Entradas del blog, Cursos, Páginas, Datos del sitio, Navegación, Home,
  SEO, Comunidad, Vídeos de YouTube). Estilo con la paleta Prixline.
- **S3** — Revisión de secciones: el singleton `site` pasa a llamarse
  `Datos del sitio` (ya no duplica el grupo "Ajustes del sitio" del sidebar y
  la tarjeta); las respuestas de blob llevan
  `Cache-Control: private, max-age=31536000, immutable` (sha content-addressed).
- **S4** — Tests: summary (store + handler), inyección del panel (idempotente,
  sin `</script>` literal, rutas/​mensajes) y suites existentes en verde.

## Tasks

- T1. Tests RED: `fetchLatestCommit`, `GET summary`, `cmsDashboard`
- T2. `fetchLatestCommit` + ruta summary + conteos + cache de blobs
- T3. `cmsDashboard.ts` + inyección en middleware + rename singleton
- T4. Verificación completa + build + commit + push
- T5. Diagnóstico del error de colecciones reportado (token ausente en Vercel)

## Log

- **L1** — Usuario: "mejores el panel de inicio no informa ni dice nada" + capturas de Panel vacío y colecciones con "Unable to load collection — JSON.parse: unexpected character at line 1 column 1 of the JSON data" + "y revisar las otras secciones".
- **L2** — Diagnóstico: `vercel env ls` no muestra `KEYSTATIC_GITHUB_SERVICE_TOKEN`; `/api/keystatic/tree` responde 503 texto → Keystatic hace `res.json()` y falla con ese error. Cargar el PAT fine-grained en Vercel Production + redeploy desbloquea las colecciones (los conteos de las tarjetas nativas aparecen cuando el árbol carga).
- **L3** — Verificación (2026-12-21): tests site **96/96** (nuevos: `fetchLatestCommit`, `GET summary`, `cmsDashboard`), root **139/139**, `astro check` 0 errores/0 warnings/2 hints, `tsc --noEmit` 0, `astro build` Complete (exit 0); el script del panel (`prx-dashboard-info`) está en el bundle server del middleware. Pendiente: `KEYSTATIC_GITHUB_SERVICE_TOKEN` en Vercel Production + redeploy para que `/api/keystatic/tree|summary` respondan 200.
- **L4** — Fix mojibake (captura usuario: "conexiÃ³n"): el shell de Keystatic no declaraba charset y el HTML reconstruido por el middleware se decodificaba como Latin-1; `withUtf8HtmlHeaders` fuerza `text/html; charset=utf-8` en la respuesta inyectada y `injectDashboardHtml` agrega `<meta charset="utf-8">` si falta. Estado de error del panel ahora muestra `—` en stats y "Sin último cambio disponible…" (no queda "Cargando…"). Tests site **99/99**, check 0/0/2, tsc 0, build Complete. Decisión del usuario: cargar `KEYSTATIC_GITHUB_SERVICE_TOKEN` con el token de `gh` CLI (scopes repo/workflow/gist/read:org) en Vercel Production.
