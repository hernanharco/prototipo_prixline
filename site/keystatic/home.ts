/**
 * Singletons de la portada (fase prixline-cms-orden): una entrada del CMS por
 * cada parte visual de la home, cada una en su propio JSON:
 *
 *   home.json            → Cabecera de la portada (título, texto y botones)
 *   home-trust.json      → Banda de datos (2012 · 813 · 11)
 *   home-latest.json     → Últimos artículos
 *   home-courses.json    → Cursos destacados
 *   home-youtube.json    → Banda de YouTube
 *   home-practices.json  → Prácticas
 *   home-community.json  → Comunidad
 *
 * Cada sección trae su `enabled` ("Mostrar en la portada") y su `order`
 * (posición 1..6); `index.astro` las ordena de menor a mayor y descarta las
 * desactivadas. Así cada sección se edita y se encuentra por separado en el
 * sidebar, sin una lista única de "Item 1..6".
 */
import { fields, singleton } from '@keystatic/core';

import { linkObject } from './shared.ts';

const enabledField = () =>
  fields.checkbox({
    label: 'Mostrar en la portada',
    description: 'Desmarcalo para ocultar esta sección sin borrar sus textos.',
  });

const orderField = () =>
  fields.integer({
    label: 'Posición en la portada',
    description: 'Orden de la sección: 1 = arriba, 6 = abajo (se ordena de menor a mayor).',
  });

export const homeSingletons = {
  home: singleton({
    label: 'Cabecera de la portada',
    path: 'content/settings/home',
    format: 'json',
    schema: {
      eyebrow: fields.text({
        label: 'Texto pequeño sobre el titular',
        description: 'Línea en mayúsculas arriba del título grande de la portada.',
      }),
      heading: fields.text({
        label: 'Título principal',
        description: 'Título grande de la portada.',
        multiline: true,
      }),
      subcopy: fields.text({
        label: 'Texto de apoyo',
        description: 'Párrafo gris debajo del eslogan dorado.',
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
  }),
  homeTrust: singleton({
    label: 'Banda de datos',
    path: 'content/settings/home-trust',
    format: 'json',
    schema: {
      enabled: enabledField(),
      order: orderField(),
      heading: fields.text({
        label: 'Título oculto (sólo lectores de pantalla)',
        description: 'No se ve en la página: lo leen los lectores de pantalla.',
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
  }),
  homeLatest: singleton({
    label: 'Últimos artículos',
    path: 'content/settings/home-latest',
    format: 'json',
    schema: {
      enabled: enabledField(),
      order: orderField(),
      eyebrow: fields.text({ label: 'Texto pequeño superior' }),
      heading: fields.text({ label: 'Título de la sección' }),
      intro: fields.text({ label: 'Texto de apoyo', multiline: true }),
      ctaLabel: fields.text({ label: 'Texto del botón' }),
    },
  }),
  homeCourses: singleton({
    label: 'Cursos destacados',
    path: 'content/settings/home-courses',
    format: 'json',
    schema: {
      enabled: enabledField(),
      order: orderField(),
      eyebrow: fields.text({ label: 'Texto pequeño superior' }),
      heading: fields.text({ label: 'Título de la sección' }),
      intro: fields.text({ label: 'Texto de apoyo', multiline: true }),
      ctaLabel: fields.text({
        label: 'Texto del botón',
        description: 'Sin el contador (se agrega automáticamente).',
      }),
    },
  }),
  homeYoutube: singleton({
    label: 'Banda de YouTube',
    path: 'content/settings/home-youtube',
    format: 'json',
    schema: {
      enabled: enabledField(),
      order: orderField(),
      eyebrow: fields.text({ label: 'Texto pequeño superior' }),
      heading: fields.text({ label: 'Título de la sección' }),
      handlePrefix: fields.text({ label: 'Texto antes del usuario de YouTube' }),
      ctaLabel: fields.text({ label: 'Texto del botón' }),
    },
  }),
  homePractices: singleton({
    label: 'Prácticas',
    path: 'content/settings/home-practices',
    format: 'json',
    schema: {
      enabled: enabledField(),
      order: orderField(),
      eyebrow: fields.text({ label: 'Texto pequeño superior' }),
      heading: fields.text({ label: 'Título de la sección' }),
      ctaLabel: fields.text({ label: 'Texto del botón' }),
    },
  }),
  homeCommunity: singleton({
    label: 'Comunidad',
    path: 'content/settings/home-community',
    format: 'json',
    schema: {
      enabled: enabledField(),
      order: orderField(),
      eyebrow: fields.text({ label: 'Texto pequeño superior' }),
      heading: fields.text({ label: 'Título de la sección' }),
      intro: fields.text({
        label: 'Texto de apoyo',
        description: '{count} se reemplaza por el número real de canales.',
        multiline: true,
      }),
    },
  }),
};
