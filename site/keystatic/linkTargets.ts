/**
 * Catálogo de destinos para el desplegable "Adónde lleva" del CMS (fase
 * prixline-cms-orden). Reemplaza el texto libre con `#ancla` o rutas a mano:
 * el editor elige una opción legible y se guarda el href canónico.
 *
 * - Anclas puras (`#seccion`): secciones de la portada. El Header las prefija
 *   con `/` (`homeAnchorHref`) para que funcionen desde cualquier página.
 * - Rutas (`/...`): páginas internas del sitio.
 */
export const LINK_TARGETS = [
  { value: '#migracion', label: 'Portada → Últimos artículos (Migración)' },
  { value: '#cursos', label: 'Portada → Cursos destacados' },
  { value: '#youtube', label: 'Portada → Banda de YouTube' },
  { value: '#practicas', label: 'Portada → Prácticas' },
  { value: '#comunidad', label: 'Portada → Comunidad' },
  { value: '/', label: 'Inicio (portada)' },
  { value: '/cursos/', label: 'Página: Cursos' },
  { value: '/articulos/', label: 'Página: Artículos' },
  { value: '/practicas/', label: 'Página: Prácticas' },
  { value: '/contacto/', label: 'Página: Contacto' },
] as const;

export type LinkTarget = (typeof LINK_TARGETS)[number]['value'];

export function isLinkTarget(value: unknown): value is LinkTarget {
  return (
    typeof value === 'string' && LINK_TARGETS.some((target) => target.value === value)
  );
}
