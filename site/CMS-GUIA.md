# Guía del CMS — qué parte de la web se edita dónde

Mapa en orden visual: de arriba hacia abajo de la página, qué campo del CMS
(`/keystatic`) alimenta cada cosa. Si una pieza no existe como campo, se anota
como **pendiente de crear**.

Regla general: guardar en el CMS = commit a `main` en GitHub ⇒ Vercel
redespliega (~35–45 s) y recién ahí cambia la web pública.
El **cuerpo HTML** de posts, cursos y páginas no se edita desde la UI (sólo
frontmatter/campos); las imágenes se suben como archivos dentro de `content` y
`site/public/media/uploads/`.

## 1. Cabecera, hero y banda de datos (portada, parte superior)

### Cabecera (`Header.astro`)
| En la web | Dónde en el CMS | Campo |
|---|---|---|
| Marca "Prixline" (izquierda) | **Navegación (cabecera y pie)** | `wordmark` — Marca del sitio (cabecera y pie) |
| Enlaces Migración · Cursos · Prácticas · Comunidad | **Navegación (cabecera y pie)** | `items[]` — Enlaces de la cabecera: `Texto visible` + desplegable `Adónde lleva`; tocá una fila para editarla o arrastrala para reordenar |
| Botón dorado "Contacto" | **Navegación (cabecera y pie)** | `cta` — Botón destacado de la cabecera (`Texto visible` + desplegable `Adónde lleva`) |
| Botón "Menú" en móvil | **Navegación (cabecera y pie)** | `menuLabel` |

### Hero (`Hero.astro`)
| En la web | Dónde en el CMS | Campo |
|---|---|---|
| Línea pequeña mayúscula "PRIXLINE — ORIENTACIÓN Y FORMACIÓN" | **Portada** → Hero | `hero.eyebrow` |
| Título grande (H1) | **Portada** → Hero | `hero.heading` |
| Frase dorada "Cursos -> prácticas -> trabajo" | **Datos del sitio** | `tagline` — Eslogan (también sale en el pie) |
| Párrafo gris de apoyo | **Portada** → Hero | `hero.subcopy` |
| Botón oscuro "Quiero migrar con responsabilidad" | **Portada** → Hero | `hero.primaryCta` (`Texto visible` + desplegable `Adónde lleva`) |
| Botón con borde "Ver los cursos" | **Portada** → Hero | `hero.secondaryCta` (`Texto visible` + desplegable `Adónde lleva`) |

### Banda de datos (`Trust.astro`)
| En la web | Dónde en el CMS | Campo |
|---|---|---|
| Número `2012` (año del post más antiguo) | — | **Calculado automático** (no editable) |
| Texto "Contenido desde" | **Portada** → Sección `Banda de datos (trust)` | `sections.trust.contentSince.label` |
| Detalle gris de esa métrica | ídem | `sections.trust.contentSince.detail` |
| Número `813` (artículos) | — | **Calculado automático** (no editable) |
| Texto "Artículos publicados" + detalle | **Portada** → `trust` | `sections.trust.articles.label` / `.detail` |
| Número `11` (canales abiertos) | — | **Calculado automático** (canales de `social.json` menos `sugerencias` y `opiniones`) |
| Texto "Canales abiertos" + detalle | **Portada** → `trust` | `sections.trust.channels.label` / `.detail` |
| Título oculto "Prixline en datos reales" | **Portada** → `trust` | `sections.trust.heading` (sólo accesibilidad, no se ve) |
| Activar/ocultar la banda | **Portada** → `trust` | `sections.trust.enabled` |
| Posición de la banda | **Portada** | `sectionOrder` |

> Todo lo visible en esta parte **ya existe en el CMS** (no falta crear
> campos). La marca vive en `Navegación → Marca del sitio`; el `name` muerto
> de `site.json` (que no se leía) se eliminó. Además el CMS tiene un botón
> flotante **«← Volver a la web»** en todas las pantallas y el Panel se adapta
> a móviles.

## Próximas partes (a recorrer en el mismo orden)
2. Últimos artículos (portada) → `sections.latest` + colección `posts`
3. Cursos destacados (portada) y catálogo `/cursos` → `sections.courses` + colección `courses`
4. Banda de YouTube (portada) → `sections.youtube` + `site.live` + singleton `videos`
5. Prácticas (portada) y `/practicas` → `sections.practices` + `pages/practicas.md`
6. Comunidad (portada), footer y `/contacto` → `sections.community` + `social.json` + `nav.footer` + `pages/contacto.md`
7. SEO por página → singleton `seo`
8. Páginas internas (`/articulos`, `/cursos`) y estados vacíos
