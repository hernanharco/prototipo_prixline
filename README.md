# Prixline

Sitio de Prixline (`https://prixline.rincom.es`): Astro + Keystatic CMS desplegado en Vercel.

## Estructura

| Ruta | Qué es |
|---|---|
| `site/` | Aplicación Astro: páginas públicas, CMS Keystatic en `/keystatic` y gate de admin en `/admin/login`. |
| `content/` | Contenido gestionado por Keystatic (cursos, artículos, páginas, settings). Generado desde `prixline.blog`. |
| `scripts/` | Importadores WordPress → `content/` y sus tests. Usan solo builtins de Node. |
| `odd/tasks/` | Documentos de tareas y estado del trabajo (ODD). |

El prototipo Figma original de la raíz fue eliminado; ya no forma parte del proyecto.

## Desarrollo

```bash
cd site && pnpm install
pnpm dev:site              # desde la raíz; ver site/ADMIN-SETUP.md para el admin
```

Setup del CMS y variables de entorno: `site/ADMIN-SETUP.md`.

## Pipeline de contenido

```bash
pnpm pipeline:courses    # content/courses/**
pnpm pipeline:posts      # content/posts/**
pnpm pipeline:pages      # content/pages/**
pnpm pipeline:settings   # content/settings/**
pnpm pipeline:youtube    # content/settings/videos.json (RSS del canal; preserva destacados)
pnpm pipeline:fixture    # los cuatro contra fixtures, sin red
pnpm test:scripts        # tests de scripts/
```

La sincronización de vídeos de YouTube también se dispara desde el CMS con el
botón **Sincronizar vídeos ahora** en **Ajustes del sitio → Vídeos de YouTube**
(`POST /api/youtube-sync`, requiere sesión de admin y
`KEYSTATIC_GITHUB_SERVICE_TOKEN`; commitea `content/settings/videos.json` en
`main`). En la portada se muestran 3 vídeos recientes y 3 destacados elegidos
en el CMS (`Destacar en la portada`).

No re-ejecutes los importadores sobre contenido ya editado desde el admin: pisan las ediciones. Detalle en `content/README.md`.

## Deploy

Vercel usa `vercel.json`: instala y construye `site/` y copia `.vercel/output` a la raíz.
