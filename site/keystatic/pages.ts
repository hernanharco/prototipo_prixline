// Colección Keystatic `pages` (T27) — espejo del corpus real de
// content/pages/*.md (2 archivos: practicas y contacto). Inventario de frontmatter hecho antes de
// escribir el schema: extractedAt 4/4 (Date vía js-yaml), originUrl 4/4
// (string), slug 4/4 (string), sourceUrl 4/4 (string), title 4/4 (string).
//
// El cuerpo del .md es HTML crudo; se expone con rawHtmlContent — NUNCA con
// un campo richtext/markdoc, que lo reescribiría.
import { collection, fields } from '@keystatic/core';

import { categoriesField } from './taxonomyField.ts';
import { isoDateField, persistText, rawHtmlContent, slugKeyField } from './helpers.ts';

export const pages = collection({
  label: 'Páginas',
  path: 'content/pages/*',
  // S2 (fase prixline-cms-ux): lista escaneable + botón "Ver en la web"
  // (las páginas viven en la raíz: /contacto, /practicas, …).
  columns: ['title', 'slug'],
  previewUrl: '/{slug}',
  slugField: 'slug',
  format: { contentField: 'content' },
  schema: {
    // Realidad: timestamp ISO sin comillas → Date de js-yaml; ver helpers.ts.
    extractedAt: isoDateField(
      'Extraído el',
      'Fecha de importación (opcional en páginas nuevas).',
      { required: false },
    ),
    originUrl: persistText('URL original', {
      description: 'Página original en WordPress (opcional en páginas nuevas).',
    }),
    slug: slugKeyField('Slug', 'También es la ruta pública (/…).'),
    sourceUrl: persistText('URL de la API (WordPress)', {
      description: 'Endpoint del que vino la página (opcional en páginas nuevas).',
    }),
    title: persistText('Título', { required: true, description: '' }),
    categories: categoriesField(),
    // ── Fase 10 (cms-coverage, S2): copy de la página de contacto.
    // Usado SOLO por content/pages/contacto.md (cableado en
    // site/src/pages/contacto/index.astro); el resto de páginas lo
    // deja vacío. `{channels}` se rellena en render con el nº real de
    // canales de comunidad.
    contact: fields.object(
      {
        eyebrow: fields.text({
          label: 'Texto pequeño superior',
          description: 'Texto sobre el titular.',
        }),
        heading: fields.text({
          label: 'Título principal',
        }),
        intro: fields.text({
          label: 'Texto de apoyo',
          description: '{channels} = nº de canales (se rellena solo).',
          multiline: true,
        }),
        chatTitle: fields.text({
          label: 'Título del chat',
        }),
        chatBody: fields.text({
          label: 'Texto del chat',
          multiline: true,
        }),
        chatCta: fields.text({
          label: 'Botón del chat',
        }),
        chatProperty: fields.text({
          label: 'ID del chat (tawk.to)',
          description: 'Identificador de la propiedad de chat.',
        }),
        channelsTitle: fields.text({
          label: 'Título de canales',
        }),
        channelsIntro: fields.text({
          label: 'Texto de canales',
          multiline: true,
        }),
        opinionsLine: fields.text({
          label: 'Línea de opiniones',
        }),
      },
      { label: 'Contacto (sólo lo usa la página contacto)' },
    ),
    // S2 (fase prixline-practicas): copy editable de la página /practicas.
    // Sólo practicas.md lo lleva; el resto de páginas lo deja vacío.
    page: fields.object(
      {
        eyebrow: fields.text({
          label: 'Texto pequeño superior',
        }),
        ctaTitle: fields.text({
          label: 'Título del recuadro',
        }),
        ctaBody: fields.text({
          label: 'Texto del recuadro',
        }),
        ctaLabel: fields.text({
          label: 'Texto del botón',
        }),
      },
      { label: 'Página /practicas (sólo lo usa practicas.md)' },
    ),
    // S4: resumen en texto plano de la sección Prácticas de la home
    // (Practices.astro ya no parsea el cuerpo HTML).
    homePreview: fields.object(
      {
        lead: fields.text({
          label: 'Entradilla',
          multiline: true,
        }),
        details: fields.array(fields.text({ label: 'Párrafo', multiline: true }), {
          label: 'Párrafos de apoyo',
          itemLabel: (props) => props.value ?? '',
        }),
      },
      { label: 'Resumen para la home (sólo practicas.md)' },
    ),
    // Cuerpo HTML crudo: ver helpers.ts (rawHtmlContent).
    content: rawHtmlContent(),
  },
});
