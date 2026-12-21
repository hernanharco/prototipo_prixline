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

import { CLEAN_CATEGORIES } from '../../scripts/category-map.ts';
import { isoDateField, persistText, rawHtmlContent, slugKeyField } from './helpers.ts';

const CATEGORY_LABELS = {
  empleo: 'Empleo',
  formacion: 'Formación',
  practicas: 'Prácticas',
  opiniones: 'Opiniones',
  recursos: 'Recursos',
  cursos: 'Cursos',
  migracion: 'Migración',
  'sin-categoria': 'Sin categoría',
} as const;

const CATEGORY_OPTIONS = CLEAN_CATEGORIES.map((value) => ({
  value,
  label: CATEGORY_LABELS[value],
}));

const FEATURED_POSITION_OPTIONS = [
  { value: 'none', label: 'No destacar en la portada' },
  { value: '1', label: '1º en Últimos artículos' },
  { value: '2', label: '2º en Últimos artículos' },
  { value: '3', label: '3º en Últimos artículos' },
  { value: '4', label: '4º en Últimos artículos' },
  { value: '5', label: '5º en Últimos artículos' },
  { value: '6', label: '6º en Últimos artículos' },
];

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
    // ── Campos de autoría (visibles en el formulario) ──────────────────
    title: persistText('Título', {
      description: 'Se muestra en la tarjeta, los listados y la ficha del artículo.',
    }),
    slug: slugKeyField('Slug (URL)', 'Nombre del archivo y URL: /articulos/<slug>/.'),
    date: isoDateField('Fecha', 'Fecha de publicación (se muestra formateada en la tarjeta).'),
    categories: fields.multiselect({
      label: 'Categorías',
      description: 'Elegí una o varias; se muestran como chips en la tarjeta.',
      options: CATEGORY_OPTIONS,
      defaultValue: [],
    }),
    excerpt: persistText('Extracto', {
      multiline: true,
      description: 'Resumen corto para tarjetas y listados.',
    }),
    thumbnail: fields.image({
      label: 'Miniatura',
      description: 'Imagen de la tarjeta (opcional). Si se vacía, la tarjeta queda sin imagen.',
      directory: 'site/public/media/uploads',
      publicPath: '/media/uploads/',
    }),
    featuredPosition: fields.select({
      label: 'Destacar en Últimos artículos (portada)',
      description:
        'Elegí una posición para fijar el artículo en la portada. Si ningún artículo está destacado, se muestran los 6 más recientes por fecha.',
      options: FEATURED_POSITION_OPTIONS,
      defaultValue: 'none',
    }),
    // Cuerpo HTML crudo editable en textarea: ver helpers.ts (rawHtmlContent).
    content: rawHtmlContent(),

    // ── Metadatos de la migración (ocultos; se preservan al guardar) ───
    id: fields.ignored(),
    sourceUrl: fields.ignored(),
    originUrl: fields.ignored(),
    originCategories: fields.ignored(),
    videoId: fields.ignored(),
    thumbnailAlt: fields.ignored(),
  },
});
