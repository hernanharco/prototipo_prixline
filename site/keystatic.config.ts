// Keystatic (T26/T27/T6) — ajustes JSON como singletons + colecciones de
// contenido markdown.
//
// Storage (T6): seleccionado por selectKeystaticStorage (site/src/lib/
// keystaticStorage.ts) con PUBLIC_KEYSTATIC_STORAGE — el `kind` debe ser
// idéntico en el bundle del servidor (API) y el de la UI, así que el flag
// es PÚBLICO y las credenciales (KEYSTATIC_*) siguen server-only. Sin el
// flag ⇒ `local` (dev y el smoke T7 de git diff); en Vercel con
// PUBLIC_KEYSTATIC_STORAGE=github ⇒ commits a la rama por defecto de
// hernanharco/prototipo_prixline (main ⇒ Vercel redespliega).
//
// Colecciones (T27): posts/courses/pages viven en site/keystatic/{posts,
// courses, pages}.ts; el schema mapea TODA clave real del corpus (inventario
// previo en cada módulo) porque Keystatic borra al guardar toda clave no
// mapeada. Smoke de lectura: node site/scripts/verify-content-reader.mjs
// (desde la raíz del repo).
//
// Rutas relativas al REPO (`content/settings/*`), sin extensión: los
// singletons JSON resuelven a `${path}.json` (getEntryDataFilepath) y esta es
// además la forma correcta para el storage github (las rutas del repo tal
// cual, sin '..'). Con storage `local` la API resuelve contra process.cwd():
// dev desde la RAÍZ del repo (`pnpm dev:site`) ⇒ content/ alcanzable (solución
// T26; el endpoint propio site/src/pages/api/keystatic/[...params].js que
// decía este comentario NUNCA existió — verificar con git log).
//
// Etiquetas y descripciones son SÓLO texto de UI en español (nunca se
// serializan en los JSON/MD). Los schemas de la portada viven en
// site/keystatic/home.ts (una entrada por sección) y los helpers de enlace
// en site/keystatic/shared.ts.
import { config, fields, singleton } from '@keystatic/core';

import { courses } from './keystatic/courses.ts';
import { homeSingletons } from './keystatic/home.ts';
import { linkObject } from './keystatic/shared.ts';
import { pages } from './keystatic/pages.ts';
import { posts } from './keystatic/posts.ts';
import { brandMark } from './keystatic/brand.ts';
import { selectKeystaticStorage } from './src/lib/keystaticStorage.ts';

// Claves comunes site.json / social.json (mismo orden que el JSON real).
const sourceMeta = {
  sourceUrl: fields.text({
    label: 'URL de origen (WordPress)',
    description: 'Sitio WordPress del que se importó.',
  }),
  extractedAt: fields.text({
    label: 'Extraído el',
    description: 'Fecha de la importación (ISO 8601).',
  }),
};

const channelSchema = {
  platform: fields.text({
    label: 'Plataforma',
    description: 'P. ej. youtube, instagram, tiktok.',
  }),
  label: fields.text({
    label: 'Nombre visible',
    description: 'Cómo se llama el canal en la web.',
  }),
  url: fields.text({
    label: 'URL',
    description: 'Enlace directo al canal.',
  }),
};

export default config({
  storage: selectKeystaticStorage(import.meta.env),
  // S1 (fase prixline-cms-ux): UI en español y sidebar agrupada. El
  // locale traduce la interfaz de Keystatic (Dashboard, botones…);
  // navigation secciona la barra lateral en Contenido / Ajustes del
  // sitio; brand.name reemplaza el "<owner>/<repo>" truncado.
  locale: 'es-ES',
  ui: {
    // S5 (fase prixline-cms-ux): monograma navy/oro de Prixline — único
    // theming oficial de Keystatic (ver site/keystatic/brand.ts).
    brand: { name: 'Prixline', mark: brandMark },
    navigation: {
      // Cada sección de la portada es una entrada propia, en orden visual.
      Portada: [
        'home',
        'homeTrust',
        'homeLatest',
        'homeCourses',
        'homeYoutube',
        'homePractices',
        'homeCommunity',
      ],
      Contenido: ['posts', 'courses', 'pages'],
      'Ajustes del sitio': ['nav', 'site', 'seo', 'social', 'videos'],
    },
  },
  collections: {
    posts,
    courses,
    pages,
  },
  singletons: {
    site: singleton({
      label: 'Datos del sitio',
      path: 'content/settings/site',
      format: 'json',
      schema: {
        tagline: fields.text({
          label: 'Eslogan',
          description:
            'Frase dorada debajo del título de la portada y repetida en el pie.',
        }),
        originSite: fields.text({
          label: 'Sitio original (referencia)',
          description: 'URL del sitio de origen; no se muestra en la web.',
        }),
        live: fields.object(
          {
            youtubeHandle: fields.text({
              label: 'Handle de YouTube (@…)',
              description: 'Se muestra en la banda de vídeos de la portada.',
            }),
            checkIntervalSeconds: fields.integer({
              label: 'Intervalo de comprobación (segundos)',
              description: 'Cada cuántos segundos se consulta si hay directo.',
            }),
            channelId: fields.text({
              label: 'ID del canal de YouTube',
              description: 'Dato técnico del canal; no se muestra.',
            }),
          },
          { label: 'Directo y YouTube' },
        ),
        ...sourceMeta,
      },
    }),
    social: singleton({
      label: 'Redes y canales',
      path: 'content/settings/social',
      format: 'json',
      schema: {
        channels: fields.array(fields.object(channelSchema, { label: 'Canal' }), {
          label: 'Canales',
          description: 'Redes y canales de la sección Comunidad.',
          itemLabel: (props) => props.fields.label.value,
        }),
        ...sourceMeta,
      },
    }),
    videos: singleton({
      label: 'Vídeos de YouTube',
      path: 'content/settings/videos',
      format: 'json',
      schema: {
        // Metadatos CALCULADOS por la sincronización (CLI
        // scripts/import-youtube.ts y endpoint /api/youtube-sync): en el
        // CMS quedan ocultos pero se preservan al guardar. Labels previos:
        // channelId «ID del canal de YouTube — de aquí se sincronizan los
        // vídeos», sourceUrl «URL de origen — canal en YouTube» y fetchedAt
        // «Sincronizado el — última sincronización (ISO 8601)».
        channelId: fields.ignored(),
        sourceUrl: fields.ignored(),
        fetchedAt: fields.ignored(),
        videos: fields.array(
          fields.object(
            {
              videoId: fields.text({
                label: 'ID del vídeo',
              }),
              title: fields.text({
                label: 'Título',
              }),
              publishedAt: fields.text({
                label: 'Publicado el',
              }),
              thumbnail: fields.text({
                label: 'Miniatura (URL de YouTube)',
                description: 'URL de YouTube, no se sube archivo.',
              }),
              url: fields.text({
                label: 'URL',
                description: 'Enlace al vídeo.',
              }),
              featuredPosition: fields.select({
                label: 'Destacar en la portada',
                description:
                  'Elegí una posición fija en la fila inferior de la portada. Si no hay suficientes destacados, los huecos se completan con los siguientes vídeos más recientes.',
                options: [
                  { value: 'none', label: 'No destacar en la portada' },
                  { value: '1', label: '1º destacado (portada)' },
                  { value: '2', label: '2º destacado (portada)' },
                  { value: '3', label: '3º destacado (portada)' },
                ],
                defaultValue: 'none',
              }),
            },
            { label: 'Vídeo' },
          ),
          {
            label: 'Vídeos',
            description: 'Lista sincronizada del canal.',
            itemLabel: (props) => props.fields.title.value,
          },
        ),
      },
    }),
    // ── Fase 10 (cms-coverage): singletons nuevos, sembrados por
    // scripts/cms-coverage.ts con el copy EXACTO que vivía hardcodeado
    // (S4 paridad). Ver odd/tasks/prixline-cms-coverage.md.
    nav: singleton({
      label: 'Navegación (cabecera y pie)',
      path: 'content/settings/nav',
      format: 'json',
      schema: {
        wordmark: fields.text({
          label: 'Marca del sitio (cabecera y pie)',
          description:
            'Texto de la marca que se ve arriba a la izquierda y en el pie de todas las páginas.',
        }),
        menuLabel: fields.text({
          label: 'Texto del botón de menú (móvil)',
          description:
            'Botón que abre el menú en pantallas chicas.',
        }),
        items: fields.array(
          linkObject('Enlace del menú', {
            href: 'Elegí a dónde lleva en el desplegable (secciones de la portada o páginas).',
            label: 'Texto que se ve en la cabecera.',
          }),
          {
            label: 'Enlaces de la cabecera',
            description:
              'Menú superior, en orden de izquierda a derecha. Tocá una fila para editar su texto y enlace, o arrastrala para reordenar.',
            itemLabel: (props) => props.fields.label.value,
          },
        ),
        cta: linkObject('Botón destacado de la cabecera', {
          href: 'Elegí a dónde lleva el botón (ej. Página: Contacto).',
          label: 'Texto del botón (ej. Contacto).',
        }),
        footer: fields.object(
          {
            blog: linkObject('Enlace del pie (Blog)', {
              href: 'Elegí a dónde lleva (ej. Página: Artículos).',
              label: 'Texto del enlace (ej. Blog).',
            }),
            originalText: fields.text({
              label: 'Texto del pie (sin enlace)',
              description:
                'Frase sin enlace antes del copyright.',
            }),
            copyright: fields.text({
              label: 'Texto tras el año (©)',
              description:
                'Lo que sigue al "© año Nombre"; p. ej. "Todos los derechos reservados.".',
            }),
          },
          { label: 'Pie de página' },
        ),
      },
    }),
    ...homeSingletons,
    seo: singleton({
      label: 'SEO',
      path: 'content/settings/seo',
      format: 'json',
      schema: {
        pages: fields.object(
          Object.fromEntries(
            ['home', 'cursos', 'articulos', 'contacto', 'practicas'].map((page) => [
              page,
              fields.object(
                {
                  title: fields.text({
                    label: 'Título (title)',
                    description: `Aparece en la pestaña y en Google — página ${page}.`,
                  }),
                  description: fields.text({
                    label: 'Meta descripción',
                    description: `Resumen para Google — página ${page}.`,
                    multiline: true,
                  }),
                },
                { label: `Página: ${page}` },
              ),
            ]),
          ),
          { label: 'Título y meta por página' },
        ),
      },
    }),
  },
});
