import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

import { generateId } from './lib/entryId';
// Familias de cursos: lista editable en content/settings/families.json.
import { FAMILY_VALUES } from './lib/familiesData.ts';

const FAMILY_ENUM = (FAMILY_VALUES.length > 0 ? FAMILY_VALUES : ['otros']) as [
  string,
  ...string[],
];

// Imported content lives at repo-root `content/`, one level above this
// package (`site/`). `base` is resolved relative to the Astro project root
// (site/), per installed astro@5.18.2 loaders/glob.js and glob.d.ts docs.
const courses = defineCollection({
  loader: glob({ base: '../content/courses', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    slug: z.string(),
    // Fase 8 (S2): familia taxonómica del curso, exigida en todo el
    // corpus (backfill scripts/apply-families.ts; cobertura fijada por
    // scripts/family-map.test.ts). Lista cerrada = taxonomía única.
    family: z.enum(FAMILY_ENUM),
    categories: z.array(z.string()).default([]),
    sourceUrl: z.string().optional(),
    // See note on extractedAt above: unquoted ISO timestamps parse as Date.
    extractedAt: z.coerce.date().optional(),
    keywords: z.string().optional(),
    description: z.string().optional(),
    syllabus: z.string().optional(),
    audience: z.string().optional(),
    objectives: z.string().optional(),
    modality: z.string().optional(),
    modalities: z.string().optional(),
  }),
});

const posts = defineCollection({
  loader: glob({
    base: '../content/posts',
    pattern: '**/*.md',
    // Entry ids: slugs numéricos coercidos a string y percent-decode de
    // UTF-8 (fallback al valor crudo si la secuencia es malformada).
    // Lógica y rationale completo en site/src/lib/entryId.ts (T16; test en
    // scripts/entry-id.test.ts).
    generateId,
  }),
  schema: z.object({
    // Fase prixline-cms-post-body: opcionales para artículos creados en el CMS.
    id: z.number().optional(),
    title: z.string(),
    // See note on extractedAt above: unquoted ISO timestamps parse as Date.
    date: z.coerce.date(),
    // Deviation from the task's `z.string()`: 55 posts carry numeric YAML
    // slugs (e.g. `slug: 100`) that parse as numbers; coerce to string.
    slug: z.coerce.string(),
    sourceUrl: z.string().optional(),
    originUrl: z.string().optional(),
    // Reality check (verified over all 813 posts): `categories` items are
    // always plain strings (spec schema kept as-is). `originCategories`
    // mixes strings with numeric items — WordPress category IDs such as
    // `- 83066696` — that js-yaml parses as numbers, so coerce items to
    // string. Documented deviation from `z.array(z.string())` for
    // originCategories only.
    categories: z.array(z.string()).default([]),
    originCategories: z.array(z.coerce.string()).optional(),
    excerpt: z.string().optional(),
    // T11: campos de medios editables desde el CMS (regla del usuario: toda
    // imagen vive en un campo de datos, cero URLs hardcodeadas en componentes).
    // `thumbnail` lo propone el importador desde el contenido origen (URL
    // i.ytimg.com de YouTube o la primera <img> absoluta) y es opcional:
    // ausente = sin medios = bloque tipográfico en la home.
    // T25: tras localizar los medios del blog origen, `thumbnail` puede ser
    // una ruta local (`/media/uploads/...`) además de una URL absoluta
    // (p. ej. i.ytimg.com de YouTube); por eso ya no se exige `.url()`.
    thumbnail: z.string().optional(),
    videoId: z.string().optional(),
    // El importador lo emite SIEMPRE ("" por defecto); el editor lo rellena
    // desde el panel y el panel puede sobreescribirlo después sin tocar código.
    thumbnailAlt: z.string().optional(),
    // Fase prixline-cms-post-body: selección manual de «Últimos artículos»
    // con un único campo: 'none' o posición '1'..'6'.
    featuredPosition: z.string().optional(),
  }),
});

const pages = defineCollection({
  loader: glob({ base: '../content/pages', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    categories: z.array(z.string()).default([]),
    slug: z.string(),
    // S5 (fase prixline-practicas): procedencia opcional en páginas nuevas.
    sourceUrl: z.string().optional(),
    originUrl: z.string().optional(),
    // See note on extractedAt above: unquoted ISO timestamps parse as Date.
    extractedAt: z.coerce.date().optional(),
    // Fase 10 (cms-coverage, S2): copy de contacto en el frontmatter de
    // contacto.md (sembrado por scripts/cms-coverage.ts, editable desde el
    // widget `pages` del CMS). Opcional: el resto de páginas no lo lleva.
    contact: z
      .object({
        eyebrow: z.string().optional(),
        heading: z.string().optional(),
        intro: z.string().optional(),
        chatTitle: z.string().optional(),
        chatBody: z.string().optional(),
        chatCta: z.string().optional(),
        chatProperty: z.string().optional(),
        channelsTitle: z.string().optional(),
        channelsIntro: z.string().optional(),
        opinionsLine: z.string().optional(),
      })
      .optional(),
    // S2 (fase prixline-practicas): copy editable de /practicas.
    page: z
      .object({
        eyebrow: z.string().optional(),
        ctaTitle: z.string().optional(),
        ctaBody: z.string().optional(),
        ctaLabel: z.string().optional(),
      })
      .optional(),
    // S4: resumen de la sección Prácticas de la home en texto plano.
    homePreview: z
      .object({
        lead: z.string(),
        details: z.array(z.string()),
      })
      .optional(),
  }),
});

export const collections = { courses, posts, pages };
