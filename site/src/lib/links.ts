/**
 * Helper de enlaces para componentes Astro (fase prixline-cms-orden).
 *
 * Los enlaces del CMS guardan anclas canónicas (`#migracion`). En la cabecera
 * (presente en todas las páginas) una ancla pura solo resolvería en la home,
 * así que se prefija con `/`: `/#migracion`.
 */
export function homeAnchorHref(href: string): string {
  return href.startsWith('#') ? `/${href}` : href;
}
