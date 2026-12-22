// Colección Keystatic `courses` (T27) — espejo del corpus real de
// content/courses/*.md (302 archivos). Inventario de frontmatter hecho antes
// de escribir el schema: extractedAt 302/302 (Date vía js-yaml), slug 302/302
// (string), sourceUrl 302/302 (string), title 302/302 (string). Sin claves
// opcionales ni vacías en la realidad actual.
//
// El cuerpo del .md es el temario (HTML/Markdown crudo); se expone con
// rawHtmlContent — NUNCA con un campo richtext/markdoc, que lo reescribiría.
import { collection } from '@keystatic/core';

// Taxonomía de familias (fase 8): misma fuente que el schema de Astro
// (site/src/content.config.ts) y la tabla scripts/course-families.ts.
import { categoriesField, familiesField } from './taxonomyField.ts';
import { hiddenContent, isoDateField, persistText, slugKeyField } from './helpers.ts';

export const courses = collection({
  label: 'Cursos',
  path: 'content/courses/*',
  // S2 (fase prixline-cms-ux): lista escaneable + botón "Ver en la web".
  columns: ['title', 'family', 'slug'],
  previewUrl: '/cursos/{slug}',
  slugField: 'slug',
  format: { contentField: 'content' },
  schema: {
    // Realidad: timestamp ISO sin comillas → Date de js-yaml; ver helpers.ts.
    extractedAt: isoDateField(
      'Extraído el',
      'Fecha de importación (opcional en cursos nuevos).',
      { required: false },
    ),
    slug: slugKeyField('Slug', 'También es el nombre del fichero.'),
    // Fase 8: familia del curso (select de la taxonomía cerrada). Es
    // editable desde el CMS: una corrección aquí gana sobre la tabla
    // (apply-families.ts no pisa valores existentes).
    family: familiesField(),
    categories: categoriesField(),
    sourceUrl: persistText('URL de origen', {
      description: 'Curso en el sitio de origen (opcional).',
    }),
    title: persistText('Título', { required: true, description: '' }),
    keywords: persistText('Palabras clave', {
      description: 'Separadas por coma; se muestran en la tarjeta y el buscador.',
    }),
    description: persistText('Presentación', {
      multiline: true,
      description: 'Texto introductorio del curso.',
    }),
    syllabus: persistText('Temarios', {
      multiline: true,
      description:
        'Contenido del temario: las líneas con – o - se muestran como viñetas; Tema/Módulo/Unidad como títulos.',
    }),
    audience: persistText('Destinatarios', {
      multiline: true,
      description: 'A quién está dirigido el curso.',
    }),
    objectives: persistText('Objetivos', {
      multiline: true,
      description: 'Objetivos del curso (una línea por objetivo).',
    }),
    modality: persistText('Modalidad', {
      description: 'Forma de cursada (por ejemplo: A distancia, OnLine).',
    }),
    modalities: persistText('Modalidades y condiciones', {
      multiline: true,
      description: 'Duración, oportunidades de examen, diploma, tutorías y otras condiciones.',
    }),
    content: hiddenContent(),
  },
});
