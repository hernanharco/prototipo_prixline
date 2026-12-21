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
// Etiquetas (fase prixline-cms-ux, S3): `label` es SÓLO texto de UI (nunca
// se serializa en los JSON/MD); `description` explica qué hace el campo y
// conserva la clave técnica entre corchetes para quien edite el repo a mano.
import { config, fields, singleton } from '@keystatic/core';

import { LINK_TARGETS } from './keystatic/linkTargets.ts';
import { courses } from './keystatic/courses.ts';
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

// Enlace {href,label} reutilizable (nav, CTA, footer). Instancia nueva
// por uso: los descriptores de campo no se comparten entre objetos.
const linkObject = (
  label: string,
  descriptions: { href?: string; label?: string } = {},
) =>
  fields.object(
    {
      href: fields.select({
        label: 'Adónde lleva',
        description:
          descriptions.href ??
          'Elegí una sección de la portada o una página del sitio en el desplegable.',
        options: LINK_TARGETS.map((target) => ({
          value: target.value,
          label: target.label,
        })),
        defaultValue: '/',
      }),
      label: fields.text({
        label: 'Texto visible',
        description: descriptions.label ?? 'Texto que se lee en el enlace.',
      }),
    },
    { label },
  );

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
      Contenido: ['posts', 'courses', 'pages'],
      // Orden visual de la página: cabecera/pie → portada → ajustes globales.
      'Ajustes del sitio': ['nav', 'home', 'site', 'seo', 'social', 'videos'],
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
      label: 'Comunidad',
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
        channelId: fields.text({
          label: 'ID del canal de YouTube',
          description: 'De aquí se sincronizan los vídeos.',
        }),
        sourceUrl: fields.text({
          label: 'URL de origen',
          description: 'Canal en YouTube.',
        }),
        fetchedAt: fields.text({
          label: 'Sincronizado el',
          description: 'Última sincronización (ISO 8601).',
        }),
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
    home: singleton({
      label: 'Portada',
      path: 'content/settings/home',
      format: 'json',
      schema: {
        hero: fields.object(
          {
            eyebrow: fields.text({
              label: 'Texto pequeño sobre el titular',
              description:
                'Línea en mayúsculas arriba del título grande de la portada.',
            }),
            heading: fields.text({
              label: 'Título principal',
              description: 'Título grande de la portada.',
              multiline: true,
            }),
            subcopy: fields.text({
              label: 'Texto de apoyo',
              description:
                'Párrafo gris debajo del eslogan dorado.',
              multiline: true,
            }),
            primaryCta: linkObject('Botón principal (izquierda)', {
              href: 'Elegí a dónde lleva el botón en el desplegable.',
              label: 'Texto del botón oscuro.',
            }),
            secondaryCta: linkObject('Botón secundario (derecha)', {
              href: 'Elegí a dónde lleva el botón en el desplegable.',
              label: 'Texto del botón con borde.',
            }),
          },
          { label: 'Cabecera de la portada' },
        ),
        // Orden de render de las secciones (index.astro lo respeta).
        sectionOrder: fields.array(
          fields.select({
            options: [
              { label: 'Banda de datos (números reales)', value: 'trust' },
              { label: 'Últimos artículos', value: 'latest' },
              { label: 'Cursos destacados', value: 'courses' },
              { label: 'Banda de YouTube', value: 'youtube' },
              { label: 'Prácticas', value: 'practices' },
              { label: 'Comunidad', value: 'community' },
            ],
            defaultValue: 'trust',
            label: 'Sección',
          }),
          {
            label: 'Orden de las secciones',
            description:
              'Arrastrá las filas para cambiar el orden de las secciones de la portada. Para ocultar una sección, abrí su bloque más abajo y desmarcá «Sección activa».',
          },
        ),
        sections: fields.object(
          {
            trust: fields.object(
              {
                enabled: fields.checkbox({
                  label: 'Sección activa',
                  description:
                    'Si la desmarcás, la banda de datos no aparece en la portada.',
                }),
                heading: fields.text({
                  label: 'Título oculto (sólo lectores de pantalla)',
                  description:
                    'No se ve en la página: lo leen los lectores de pantalla.',
                }),
                contentSince: fields.object(
                  {
                    label: fields.text({
                      label: 'Etiqueta debajo del año',
                      description:
                        'Texto bajo el número de año (el número se calcula solo con el post más antiguo).',
                    }),
                    detail: fields.text({
                      label: 'Detalle gris de la métrica',
                      description: 'Frase de apoyo bajo la etiqueta.',
                    }),
                  },
                  { label: 'Año más antiguo (automático)' },
                ),
                articles: fields.object(
                  {
                    label: fields.text({
                      label: 'Etiqueta debajo del contador',
                      description:
                        'Texto bajo el número de artículos publicados (el número se calcula solo).',
                    }),
                    detail: fields.text({
                      label: 'Detalle gris de la métrica',
                      description: 'Frase de apoyo bajo la etiqueta.',
                    }),
                  },
                  { label: 'Artículos publicados (automático)' },
                ),
                channels: fields.object(
                  {
                    label: fields.text({
                      label: 'Etiqueta debajo del contador',
                      description:
                        'Texto bajo el número de canales abiertos (el número se calcula solo).',
                    }),
                    detail: fields.text({
                      label: 'Detalle gris de la métrica',
                      description: 'Frase de apoyo bajo la etiqueta.',
                    }),
                  },
                  { label: 'Canales abiertos (automático)' },
                ),
              },
              { label: 'Banda de datos' },
            ),
            latest: fields.object(
              {
                enabled: fields.checkbox({
                  label: 'Sección activa',
                }),
                eyebrow: fields.text({
                  label: 'Texto pequeño superior',
                }),
                heading: fields.text({
                  label: 'Título de la sección',
                }),
                intro: fields.text({
                  label: 'Texto de apoyo',
                  multiline: true,
                }),
                ctaLabel: fields.text({
                  label: 'Texto del botón',
                }),
              },
              { label: 'Últimos artículos' },
            ),
            courses: fields.object(
              {
                enabled: fields.checkbox({
                  label: 'Sección activa',
                }),
                eyebrow: fields.text({
                  label: 'Texto pequeño superior',
                }),
                heading: fields.text({
                  label: 'Título de la sección',
                }),
                intro: fields.text({
                  label: 'Texto de apoyo',
                  multiline: true,
                }),
                ctaLabel: fields.text({
                  label: 'Texto del botón',
                  description: 'Sin el contador (se agrega automáticamente).',
                }),
              },
              { label: 'Cursos destacados' },
            ),
            youtube: fields.object(
              {
                enabled: fields.checkbox({
                  label: 'Sección activa',
                }),
                eyebrow: fields.text({
                  label: 'Texto pequeño superior',
                }),
                heading: fields.text({
                  label: 'Título de la sección',
                }),
                handlePrefix: fields.text({
                  label: 'Texto antes del usuario de YouTube',
                }),
                ctaLabel: fields.text({
                  label: 'Texto del botón',
                }),
              },
              { label: 'Banda de YouTube' },
            ),
            practices: fields.object(
              {
                enabled: fields.checkbox({
                  label: 'Sección activa',
                }),
                eyebrow: fields.text({
                  label: 'Texto pequeño superior',
                }),
                heading: fields.text({
                  label: 'Título de la sección',
                }),
                ctaLabel: fields.text({
                  label: 'Texto del botón',
                }),
              },
              { label: 'Prácticas' },
            ),
            community: fields.object(
              {
                enabled: fields.checkbox({
                  label: 'Sección activa',
                }),
                eyebrow: fields.text({
                  label: 'Texto pequeño superior',
                }),
                heading: fields.text({
                  label: 'Título de la sección',
                }),
                intro: fields.text({
                  label: 'Texto de apoyo',
                  description: '{count} se reemplaza por el número real de canales.',
                  multiline: true,
                }),
              },
              { label: 'Comunidad' },
            ),
          },
          { label: 'Textos por sección' },
        ),
      },
    }),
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
