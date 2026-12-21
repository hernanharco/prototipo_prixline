# Prixline — admin sin login de GitHub (token de servicio)

Objetivo: tras el login de authCore (Google), `/admin` entra directo a Keystatic sin
pedir "Log in with GitHub". El navegador necesita el token de GitHub porque en modo
`github` Keystatic habla directo con `api.github.com` (`keystatic-gh-access-token`
en cookie legible por JS); el servidor lo entrega sólo tras validar el JWT de authCore.

## Specs

- **S1** — Variable server-only `KEYSTATIC_GITHUB_SERVICE_TOKEN` (PAT fine-grained de
  un solo repo `hernanharco/prototipo_prixline` con Contents read/write). Si no está
  definida, o el storage no es `github`, o el valor no tiene forma segura
  (`/^[A-Za-z0-9_.-]+$/`), el comportamiento actual (login GitHub OAuth) queda intacto.
- **S2** — Con token válido y JWT de authCore verificado, el middleware responde:
  - `POST /api/keystatic/github/refresh-token` → `200` vacío + `Set-Cookie`
    `keystatic-gh-access-token=<token>; Path=/keystatic; Max-Age=28800; SameSite=Lax; Secure`
    (sin `HttpOnly`: el cliente lo lee por `document.cookie`; path acotado a `/keystatic`).
  - `GET /api/keystatic/github/login` y `.../repo-not-found` → `302 /keystatic` + misma cookie.
  - `.../github/logout` → `302 /keystatic` + cookie expirada (`Max-Age=0`).
  - Cualquier otro path (incluido `oauth/callback` y el resto de `/api/keystatic/*`) no se toca.
- **S3** — El shim corre únicamente dentro de la rama autenticada del middleware
  (`verifyToken` OK); sin JWT válido se mantiene el gate fail-closed (302/401).
- **S4** — Documentación: `site/ADMIN-SETUP.md` (cómo crear el PAT y setear la env) y
  `site/env.example` (variable comentada). Tests puros en
  `site/src/lib/keystaticServiceToken.test.mjs`.

## Tasks

- T1. Documento ODD + mirror + todo
- T2. RED: test de `keystaticServiceToken.test.mjs`
- T3. Implementar `site/src/lib/keystaticServiceToken.ts` + middleware
- T4. Docs `site/ADMIN-SETUP.md` y `site/env.example`
- T5. Verificación completa (tests, check, tsc, build) + commit + push

## Log

- **L1** — Usuario: "mejoremos el codigo que pase sin pedir esto" (captura de la pantalla GitHub OAuth de Keystatic).
- **L2** — Mapa de Keystatic 0.6.9 (explorer): cliente `getAuth` lee `document.cookie['keystatic-gh-access-token']`; si falta hace `POST /api/keystatic/github/refresh-token` y exige 200 + cookie visible; datos van directo a `api.github.com` con `Authorization: Bearer`. No hay config de GitHub App ni storage custom.
- **L3** — Verificación (2026-12-21): `keystaticServiceToken.test.mjs` **10/10** (RED→GREEN), suite site **71/71**, root **139/139**, `astro check` 0 errores/0 warnings/2 hints, `tsc --noEmit` 0, `astro build` Complete (exit 0). Falta que el usuario cree el PAT y setee `KEYSTATIC_GITHUB_SERVICE_TOKEN` en Vercel Production para activar el modo sin login de GitHub; sin la env el comportamiento es el OAuth actual.

- **L4** — Superseded por `odd/tasks/prixline-cms-server-api.md` (el modo github de cliente y este shim se eliminaron; el PAT ya no va al navegador).
