/**
 * Helpers de schema compartidos por los singletons del CMS (fase
 * prixline-cms-orden): enlace con desplegable de destino ("Adónde lleva") y
 * metadatos de importación comunes.
 */
import { fields } from '@keystatic/core';

import { LINK_TARGETS } from './linkTargets.ts';

/**
 * Enlace editable: `href` es un desplegable con destinos conocidos del sitio
 * (secciones de la portada o páginas internas) y `label` su texto visible.
 */
export const linkObject = (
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
