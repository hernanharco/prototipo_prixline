// Colección Keystatic `posts` (T27) — espejo del corpus real de
// content/posts/*.md (813 archivos). Inventario de frontmatter hecho antes de
// escribir el schema (Keystatic borra al guardar toda clave no mapeada):
//   categories 813/813 (array<string>), date 813/813 (Date vía js-yaml),
//   excerpt 813/813 (string; vacío en 170), id 813/813 (number),
//   originCategories 813/813 (array<string>), originUrl 813/813 (string),
//   slug 813/813 (string; 55 van entrecomillados como número),
//   sourceUrl 813/813 (string), thumbnail 471/813 (string, opcional),
//   thumbnailAlt 813/813 (string, siempre vacía), title 813/813 (string;
//   vacío en 9), videoId 94/813 (string, opcional).
//
// El cuerpo del .md es HTML crudo (se renderiza en build con set:html +
// sanitizer); se expone con rawHtmlContent — NUNCA con un campo
// richtext/markdoc, que reescribiría el HTML.
import { collection, fields } from '@keystatic/core';

import { isoDateField, persistText, rawHtmlContent, slugKeyField } from './helpers.ts';

export const posts = collection({
  label: 'Entradas del blog',
  path: 'content/posts/*',
  // S2 (fase prixline-cms-ux): lista escaneable + botón "Ver en la web".
  columns: ['title', 'date', 'slug'],
  previewUrl: '/articulos/{slug}',
  // El slug vive en el nombre de archivo Y en el frontmatter: `slugKeyField`
  // serializa serializeWithSlug(...).value para que la clave NO desaparezca al
  // guardar (Astro la exige). Riesgo T27 resuelto en T1 — ver helpers.ts.
  slugField: 'slug',
  // El cuerpo del .md se almacena en el campo `content` (texto crudo).
  format: { contentField: 'content' },
  schema: {
    id: fields.integer({
      label: 'ID de origen (WordPress, opcional)',
      description: 'Sólo para artículos importados; en uno nuevo podés dejarlo vacío.',
    }),
    // Realidad: vacío ('') en 9/813 → persistText conserva la clave al guardar.
    title: persistText('Título', { description: '' }),
    // Realidad: timestamp ISO sin comillas → Date de js-yaml; ver helpers.ts.
    date: isoDateField('Fecha', 'Fecha de publicación.'),
    slug: slugKeyField('Slug', 'También es el nombre del fichero.'),
    sourceUrl: persistText('URL de la API (WordPress, opcional)', {
      description: 'Sólo para artículos importados; en uno nuevo podés dejarlo vacío.',
    }),
    originUrl: persistText('URL original (opcional)', {
      description: 'Sólo para artículos importados; en uno nuevo podés dejarlo vacío.',
    }),
    // Realidad: 1550 items, todos string (sin numéricos ni null).
    categories: fields.array(fields.text({ label: 'Categoría' }), {
      label: 'Categorías',
      itemLabel: (props) => props.value ?? '',
    }),
    originCategories: fields.array(
      fields.text({ label: 'Categoría de origen' }),
      {
        label: 'Categorías originales (WordPress)',
        description: 'Clasificación original del blog.',
        itemLabel: (props) => props.value ?? '',
      },
    ),
    // Realidad: vacío ('') en 170/813 → persistText conserva la clave.
    excerpt: persistText('Extracto', {
      multiline: true,
      description: 'Resumen en las tarjetas; vacío en algunas entradas.',
    }),
    // Opcional en la realidad (471/813). S4 (fase prixline-cms-ux):
    // campo image — valor serializado = publicPath + slug + '/' +
    // fichero (YA es la ruta pública que pinta /articulos/); en disco,
    // site/public/media/uploads/<slug>/thumbnail.<ext>. Los valores
    // migrados los escribe scripts/migrate-post-thumbnails.ts.
    thumbnail: fields.image({
      label: 'Miniatura',
      description:
        'Imagen de la tarjeta. Opcional: si se vacía, la entrada queda sin miniatura.',
      directory: 'site/public/media/uploads',
      publicPath: '/media/uploads/',
    }),
    // Opcional en la realidad (94/813).
    videoId: fields.text({
      label: 'ID del vídeo (YouTube)',
      description: 'Vídeo relacionado con la entrada.',
    }),
    // Clave que el importador emite SIEMPRE ('' por defecto) → persistText.
    thumbnailAlt: persistText('Texto alternativo de la miniatura', {
      description: 'Accesibilidad (alt) de la imagen.',
    }),
    // Fase prixline-cms-post-body: elegir a mano los artículos de
    // «Últimos artículos» de la portada. Si ningún post está marcado,
    // la portada muestra los 6 más recientes por fecha.
    featured: fields.checkbox({
      label: 'Mostrar en Últimos artículos (portada)',
      description:
        'Marcalo para que este artículo aparezca en la sección Últimos artículos de la portada.',
    }),
    featuredOrder: fields.integer({
      label: 'Posición en Últimos artículos',
      description:
        'Sólo si está marcado arriba: 1 = primero, 2 = segundo… (0 o vacío = después de los numerados).',
    }),
    // Cuerpo HTML crudo editable en textarea: ver helpers.ts (rawHtmlContent).
    content: rawHtmlContent(),
  },
});
