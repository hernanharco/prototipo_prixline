# Admin de Prixline — guía de setup

Cómo queda el `/admin` (Keystatic) en producción: login único vía
**authCore** (Google) y escritura en **GitHub**
(`hernanharco/prototipo_prixline`) **desde el servidor**. El navegador nunca
habla con `api.github.com` ni ve ningún token de GitHub.

## Cómo funciona el flujo

```
/admin/login ──(Google OAuth vía authCore)──▶ /keystatic
     │                                              │
     │  gate: middleware exige JWT (cookie         │ guardar ⇒ POST
     │  `token`, JWKS + iss de authCore)            │ /api/keystatic/update
     │                                              ▼
     └────────────────────────── servidor (Vercel) ⇒ commit a main
                                 vía GitHub API con KEYSTATIC_GITHUB_SERVICE_TOKEN
                                 ⇒ Vercel redespliega
```

- **Sin las dos `AUTHCORE_*` el gate queda cerrado** (fail-closed): todo
  `/keystatic`, `/admin` y `/api/keystatic` redirige a `/admin/login` o
  devuelve 401.
- **Modo servidor (fase `prixline-cms-server-api`)**: el cliente de Keystatic
  corre en modo `local` y llama a nuestro dominio:
  `GET /api/keystatic/tree`, `GET /api/keystatic/blob/{sha}/{path…}`,
  `POST /api/keystatic/update`. La ruta propia
  (`site/src/pages/api/keystatic/[...params].ts`, por delante de la inyectada
  por `@keystatic/astro`) las atiende con GitHub Git Data API desde Vercel.
- **`PUBLIC_KEYSTATIC_STORAGE` ya no se usa** (se ignora si quedó seteada).
  Las `KEYSTATIC_GITHUB_CLIENT_ID/SECRET` y `KEYSTATIC_SECRET` tampoco son
  necesarias para el admin actual; pueden quedarse sin uso.

## Paso 1 — PAT fine-grained en GitHub (una sola vez)

1. GitHub → Settings → Developer settings → **Fine-grained tokens** →
   Generate new token.
2. **Repository access**: Only select repositories →
   `hernanharco/prototipo_prixline`.
3. **Permissions**: `Contents` → **Read and write** (Metadata queda read-only).
4. Expiración corta (p. ej. 90 días) y generar el token (`github_pat_…`).

## Paso 2 — Variables en Vercel (Project → Settings → Environment Variables → Production)

| Variable | Valor |
|---|---|
| `AUTHCORE_JWKS_URL` | `https://api-authcore.rincom.es/.well-known/jwks.json` |
| `AUTHCORE_JWT_ISSUER` | `https://api-authcore.rincom.es` |
| `KEYSTATIC_GITHUB_SERVICE_TOKEN` | el PAT fine-grained del paso 1 (**server-only, nunca `PUBLIC_`**) |
| `PUBLIC_YOUTUBE_API_KEY` | *(opcional, T10 — badge EN VIVO)* |

Tras añadir/cambiar variables hay que **redeploy** (las funciones toman la
env en un deployment nuevo).

## Paso 3 — Desarrollo local

```bash
cp site/env.example site/.env   # completar AUTHCORE_* y el PAT
pnpm dev:site                   # desde la RAÍZ del repo
```

En dev el admin usa el **mismo** handler server-side: guardar hace commits
reales a `main` en GitHub (y Vercel redespliega). Cuidado con pruebas.

## Qué se puede editar

- Directorios permitidos (validados en servidor, sin `..`, `\` ni prefijos
  trampa): `content/posts`, `content/courses`, `content/pages`,
  `content/settings` y el media store `site/public/media/uploads`.
- Las imágenes (`fields.image`, p. ej. thumbnail de posts) viajan dentro de
  `POST /api/keystatic/update` como `additions` y se commitean al mismo repo.
- Guardar = commit a `main` (`content: update via /admin (...)`); si la rama
  se movió mientras se editaba, el servidor reintenta una vez sobre el nuevo
  head; si el conflicto persiste responde 409 y el admin pide recargar.

## Medios (media store)

- Las imágenes migradas del blog viven en **`site/public/media/uploads/`**
  (rastreadas en git) y se referencian como `/media/uploads/...`.
- Si se añade un `fields.image` nuevo, su `directory` debe apuntar a
  `site/public/media/uploads`.

## Seguridad

- El PAT sólo vive en Vercel (server-only). El navegador únicamente recibe
  HTML/JSON de nuestro dominio y nunca un token de GitHub.
- El gate de authCore sigue siendo obligatorio: `/api/keystatic/*` responde
  401 sin JWT válido; `/keystatic` y `/admin` redirigen a `/admin/login`.
- El PAT es de un solo repo y de escritura de contenido; rotalo si se filtra
  y ajustá su expiración.

## Reglas

1. **No re-ejecutar los importadores** (`pnpm pipeline:*`) sobre contenido ya
   editado desde el admin: regeneran `content/` desde WordPress y pisarían
   las ediciones.
2. El admin escribe a la **rama por defecto** (`main`): cada guardado
   redespliega Vercel (~45 s).
3. El gate falla cerrado: cualquier duda de config ⇒ login en vez de acceso.

Referencias: `site/env.example`, `odd/tasks/prixline-cms-server-api.md`,
`odd/tasks/prixline-admin-auth.md`, `core/auth/AUTH-FLOW.md`.
