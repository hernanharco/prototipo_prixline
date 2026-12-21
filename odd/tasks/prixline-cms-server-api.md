# Prixline — CMS server-side: adiós `api.github.com` en el navegador

Objetivo: el admin usa solo el login de authCore (Google). El navegador habla
únicamente con nuestro dominio; el servidor habla con GitHub usando
`KEYSTATIC_GITHUB_SERVICE_TOKEN` (server-only). Se elimina el modo `github` de
Keystatic en el cliente (login GitHub, PAT en cookie, shim `github/*`).

## Specs

- **S1** — `site/src/lib/keystaticStorage.ts` (`selectKeystaticStorage`) devuelve
  siempre `{ kind: 'local' }`: el cliente de Keystatic nunca llama a
  `api.github.com` ni a `/api/keystatic/github/*`. `PUBLIC_KEYSTATIC_STORAGE`
  deja de tener efecto.
- **S2** — Ruta propia `site/src/pages/api/keystatic/[...params].ts`
  (`prerender = false`) que implementa el contrato del modo local de Keystatic
  detrás del gate authCore existente:
  - `GET /api/keystatic/tree` (header `no-cors: 1`; si falta → 400 `Bad Request`):
    200 JSON array de entries `{path, mode, type, sha}` de
    `hernanharco/prototipo_prixline` rama `main`, filtrado a los directorios
    permitidos (`content/posts`, `content/courses`, `content/pages`,
    `content/settings`, `site/public/media/uploads`) más sus directorios
    ancestros; ordenados por profundidad para que un padre preceda a sus hijos.
  - `GET /api/keystatic/blob/{sha}/{path…}` (header `no-cors: 1` y `path`
    permitido; si no → 400): bytes del blob de GitHub (200, sin content-type) o
    404 si no existe / sha inválido.
  - `POST /api/keystatic/update` (`no-cors: 1` + `content-type: application/json`
    exactos; si no → 400 `Bad Request`; JSON `{additions:[{path,contents(base64)}],
    deletions:[{path}]}` inválido o path no permitido → 400 `Bad data`): valida,
    crea blobs, árbol (`base_tree`), commit y mueve `refs/heads/main`; reintenta
    una vez si la rama se movió (422); devuelve 200 JSON con el array completo de
    entries del árbol nuevo. Conflicto persistente → 409; error de GitHub → 502.
  - Sin token configurado → 503 texto claro; el gate authCore sigue antes
    (401/302).
- **S3** — Directorios permitidos y validación de paths (`isAllowedFilePath`):
  sin `\`, sin `.`/`..`, no vacío, dentro de un directorio permitido; reutilizado
  por blob y update.
- **S4** — Se elimina el shim de cookie de servicio (`keystaticServiceToken.ts`,
  su test y el bloque en `site/src/middleware.ts`).
- **S5** — Docs: `site/ADMIN-SETUP.md` y `site/env.example` actualizados (solo
  `AUTHCORE_*` + `KEYSTATIC_GITHUB_SERVICE_TOKEN`; ya no hay login GitHub ni
  credenciales OAuth de navegador).

## Tasks

- T1. Documento ODD + mirror + todo
- T2. RED: tests puros de paths, store GitHub (fetch mock) y handler
- T3. Implementar `keystaticContentPaths.ts`, `keystaticGithubStore.ts`, `keystaticServerApi.ts`, ruta `site/src/pages/api/keystatic/[...params].ts`
- T4. Cliente: `selectKeystaticStorage` → local; quitar shim de `middleware.ts`, borrar `keystaticServiceToken.*`; actualizar `keystaticStorage.test.mjs`
- T5. Docs `ADMIN-SETUP.md` + `env.example`
- T6. Verificación completa (tests, check, tsc, build; manifiesto de rutas) + commit + push

## Log

- **L1** — Usuario: "para que estamoq utilizanso api.github.com podemos omitir esta parte se siente mala experienciq".
- **L2** — Contrato verificado: modo local = 3 rutas (`tree`, `blob`, `update`); entries = `{path, mode, type, sha}` con `040000`/`100644` (idéntico a Git); imágenes (`fields.image`) viajan como `additions` en `update`; GitHub `git/trees/main?recursive=1` devuelve 2162 entries (383 tree + 1779 blob), sin truncar.
- **L3** — Astro 5.18: `createRoutesList` ordena `[...fileBased, ...injected]` con sort estable; ruta de archivo debe ganar a la inyectada por `@keystatic/astro` (verificar en manifiesto del build; aviso de colisión esperado en log).
- **L4** — Verificación (2026-12-21): tests site **87/87** (27 nuevos: paths, store GitHub con fetch mock, handler HTTP: 400/404/409/502/503, retry 422), root **139/139**, `astro check` 0 errores/0 warnings/2 hints, `tsc --noEmit` 0, `astro build` Complete (exit 0). Manifiesto `.vercel/output/.../manifest_*.mjs`: dos entries `/api/keystatic/[...params]`; la del proyecto (`src/pages/api/keystatic/[...params].ts`, origin project) aparece **antes** que la inyectada por `@keystatic/astro/internal/keystatic-api.js` → `matchRoute` usa la nuestra.
- **L5** — Pendiente del usuario para activar: crear el PAT fine-grained (`Contents: Read and write`, solo `hernanharco/prototipo_prixline`) y cargarlo como `KEYSTATIC_GITHUB_SERVICE_TOKEN` en Vercel Production + redeploy. Sin esa env el handler responde 503 tras el login de authCore.
