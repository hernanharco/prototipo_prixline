# Guía del CMS — qué parte de la web se edita dónde

Mapa en orden visual: de arriba hacia abajo de la página, qué entrada del CMS
(`/keystatic`) alimenta cada cosa.

Regla general: guardar en el CMS = commit a `main` en GitHub ⇒ Vercel
redespliega (~35–45 s) y recién ahí cambia la web pública.
El **cuerpo** de posts y páginas se edita con el **editor visual**
`Cuerpo del contenido` (lo que ves es lo que se publica): barra con párrafo,
Título, Subtítulo, negrita, cursiva, listas, enlace, imagen, YouTube, Icono
(✅, 🎯…) y cita, más un botón `HTML` para editar la fuente si hace falta. Se
sanea al compilar. Las imágenes viven en `site/public/media/uploads/`.

El sidebar está agrupado como la página:
- **Portada**: una entrada por sección (Cabecera, Banda de datos, Últimos
  artículos, Cursos destacados, Banda de YouTube, Prácticas, Comunidad).
  Cada sección tiene `Mostrar en la portada` y `Posición en la portada`
  (1 = arriba, 6 = abajo; se ordena de menor a mayor).
- **Contenido**: Entradas del blog · Cursos · Páginas.
- **Ajustes del sitio**: Navegación (cabecera y pie) · Datos del sitio · SEO ·
  Redes y canales · Vídeos de YouTube.

## 1. Cabecera, hero y banda de datos (portada, parte superior)

### Cabecera y pie (`Navegación (cabecera y pie)`)
| En la web | Dónde en el CMS | Campo |
|---|---|---|
| Marca "Prixline" | **Ajustes del sitio → Navegación (cabecera y pie)** | `Marca del sitio (cabecera y pie)` |
| Enlaces Migración · Cursos · Prácticas · Comunidad (o YouTube) | **Navegación (cabecera y pie)** | `Enlaces de la cabecera`: cada fila se toca para editar (`Texto visible` + desplegable `Adónde lleva`, que incluye `Portada → Banda de YouTube` = `#youtube`) y se arrastra para reordenar |
| Botón dorado "Contacto" | **Navegación (cabecera y pie)** | `Botón destacado de la cabecera` |
| Botón "Menú" en móvil | **Navegación (cabecera y pie)** | `Texto del botón de menú (móvil)` |
| Pie: Blog, sugerencias, opiniones, copyright | **Navegación (cabecera y pie)** | bloque `Pie de página` |

### Cabecera de la portada (`/keystatic/singleton/home`)
| En la web | Campo |
|---|---|
| Línea pequeña en mayúsculas | `Texto pequeño sobre el titular` |
| Título grande | `Título principal` |
| Frase dorada "Cursos -> prácticas -> trabajo" | Se edita en **Datos del sitio → Eslogan** (también sale en el pie) |
| Párrafo gris | `Texto de apoyo` |
| Botón oscuro principal | `Botón principal (izquierda)` (`Texto visible` + desplegable `Adónde lleva`) |
| Botón con borde secundario | `Botón secundario (derecha)` |

### Banda de datos (`/keystatic/singleton/homeTrust`)
| En la web | Campo |
|---|---|
| `2012` (año del post más antiguo) | **Automático**, no se edita |
| "Contenido desde" + detalle gris | `Año más antiguo (automático)` → `Etiqueta debajo del año` / `Detalle gris de la métrica` |
| `813` (artículos) | **Automático** |
| "Artículos publicados" + detalle | `Artículos publicados (automático)` |
| `11` (canales abiertos = `Redes y canales` menos `sugerencias` y `opiniones`) | **Automático** |
| "Canales abiertos" + detalle | `Canales abiertos (automático)` |
| Título oculto de accesibilidad | `Título oculto (sólo lectores de pantalla)` |
| Mostrar/ocultar y posición | `Mostrar en la portada` · `Posición en la portada` |

## Últimos artículos: textos, selección y creación de artículos
- **Textos de la sección**: **Portada → Últimos artículos** (`home-latest.json`):
  `Texto pequeño superior` (eyebrow), `Título de la sección`, `Texto de apoyo`,
  `Texto del botón`, `Mostrar en la portada`, `Posición en la portada`.
- **Qué 6 artículos se muestran**: por defecto, los 6 con `Fecha` más reciente.
  Para elegirlos a mano: abrí cada artículo en **Contenido → Entradas del blog** y
  en **`Destacar en Últimos artículos (portada)`** elegí `1º`…`6º` (o `No destacar`).
  Si hay al menos uno destacado, se muestran sólo los destacados en ese orden
  (máx. 6); si no hay ninguno, sigue el automático por fecha.
- **Formulario de artículo** (crear o modificar): sólo campos de autoría —
  `Título`, `Slug (URL)`, `Fecha`, `Categorías` (botón **Administrar
  categorías**: modal para elegir, agregar o quitar de la lista global,
  compartida por Entradas del blog, Cursos y Páginas; muestra cuántas
  entradas usan cada una y no deja quitar las que están en uso),
  `Miniatura`, `Destacar en Últimos artículos (portada)` y `Cuerpo del
  contenido (HTML)`.
- **Extracto**: ya no se muestra en el formulario; el resumen sale del
  `Cuerpo del contenido` (primer párrafo) si la entrada no trae uno guardado.
- **Metadatos de la migración** (`ID de origen`, `URL de la API`, `URL original`,
  `Categorías originales`, `ID del vídeo`, `Texto alternativo de la miniatura`):
  **ocultos** en el formulario, se preservan intactos al guardar (campos
  `fields.ignored`). En un artículo nuevo no se escriben.
- **Crear un artículo**: **Contenido → Entradas del blog** → botón **Agregar**
  (arriba a la derecha) → completar los campos visibles → **Save**.
- **Modificar un artículo**: **Contenido → Entradas del blog** → buscar por título
  → tocar la fila → editar campos o el **`Cuerpo del contenido`** (editor visual) → **Save**.
- **Tarjeta**: `Fecha` (se muestra formateada), `Título`, `Categorías` (chips),
  `Miniatura` (opcional) y el enlace `/articulos/<slug>/` son automáticos.

## Resto de secciones de la portada (una entrada cada una)
| Sección | Entrada CMS | Posición inicial |
|---|---|---|
| Últimos artículos | **Portada → Últimos artículos** (`home-latest.json`) | 2 |
| Cursos destacados | **Portada → Cursos destacados** (`home-courses.json`) | 3 |
| Banda de YouTube | **Portada → Banda de YouTube** (`home-youtube.json`) | 4 |
| Prácticas | **Portada → Prácticas** (`home-practices.json`) | 5 |
| Comunidad | **Portada → Comunidad** (`home-community.json`) | 6 |

Todas comparten `Mostrar en la portada` + `Posición en la portada` y sus
textos propios (`Texto pequeño superior`, `Título de la sección`, `Texto de
apoyo`, `Texto del botón`).

## Contenido y ajustes globales
- **Entradas del blog** (`/collection/posts`): artículos (título, fecha,
  categorías, extracto, miniatura, video, `Mostrar en Últimos artículos`,
  `Posición en Últimos artículos` y `Cuerpo del contenido (HTML)` editable.
- **Cursos** (`/collection/courses`): título, `Familia` (botón
  **Administrar familias**: modal con la lista global, cuántos cursos usa cada
  una, alta/baja y bloqueo al quitar una familia en uso), `Categorías`
  (misma lista global que el blog y las páginas), `Palabras clave`,
  `Presentación`, `Temarios`, `Destinatarios`, `Objetivos`, `Modalidad` y
  `Modalidades y condiciones` (campos de texto separados; la ficha pública
  muestra la modalidad en un recuadro propio y el resto en secciones). Al
  enfocar un campo multilínea aparece una **barra contextual única** con todas las opciones
  (Párrafo, Viñeta, Tema, Módulo, Unidad e Icono con paleta de emojis) para escribir sin repetir herramientas
  en cada textarea.
  `URL de origen` y `Extraído el` son opcionales para cursos nuevos.
- **Páginas** (`/collection/pages`): `practicas` y `contacto` (campos `page`,
  `contact`, `homePreview`), con la misma lista de `Categorías`; `Extraído el`
  es opcional en páginas nuevas.
- **Datos del sitio** (`site.json`): eslogan, sitio original y datos del
  directo/YouTube.
- **SEO** (`seo.json`): título y meta descripción por página.
- **Redes y canales** (`social.json`): canales sociales de la web.
- **Vídeos de YouTube** (`videos.json`): lista sincronizada de la portada.
  El botón **Sincronizar vídeos ahora** (abajo a la derecha) trae el feed del
  canal y guarda `videos.json` sin salir del CMS; `ID del canal de YouTube`,
  `URL de origen` y `Sincronizado el` son datos técnicos calculados por la
  sincronización (ocultos, se preservan al guardar). El canal que se
  sincroniza se define en **Datos del sitio → Directo y YouTube → ID del canal
  de YouTube** (`live.channelId`); la sincronización escribe ese valor y su
  URL de feed en `videos.json`. En cada vídeo,
  `Destacar en la portada` fija la posición de la fila inferior: la portada
  muestra **3 recientes** (fila de arriba) y **3 destacados** en el orden
  elegido; si faltan destacados, se completan con los siguientes recientes.
  Los destacados se conservan aunque salgan de los 12 últimos del feed.
