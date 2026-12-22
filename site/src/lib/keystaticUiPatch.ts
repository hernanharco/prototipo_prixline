/**
 * site/src/lib/keystaticUiPatch.ts — parche de build para el buscador de
 * colecciones de Keystatic 0.6.9.
 *
 * Bug de la versión: CollectionTable filtra sólo por `item.name` (el slug):
 *   entriesWithData.filter(item => item.name.toLowerCase().includes(searchTerm.toLowerCase()))
 * Por eso buscar el título visible («CURSO DE LIDERAZGO Y MOTIVACION») no
 * encuentra nada si el slug usa guiones u otra normalización.
 *
 * `astro.config.mjs` aplica este transform de Vite al bundle
 * `@keystatic/core/dist/keystatic-core-ui.js`: reemplaza el filtro por uno que
 * compara el término normalizado (minúsculas, sin acentos, guiones como
 * espacios) contra el slug y todos los campos de texto de la entrada (título,
 * familia, categorías, etc.).
 */

export const KEYSTATIC_SEARCH_TARGET =
  'entriesWithData.filter(item => item.name.toLowerCase().includes(searchTerm.toLowerCase()))';

const PATCHED_FILTER = `(() => {
    const normalize = (value) => value.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
    const term = normalize(searchTerm).trim();
    if (!term) return entriesWithData;
    const addValues = (values, value) => {
      if (typeof value === 'string') {
        const normalized = normalize(value);
        values.push(normalized, normalized.replace(/-/g, ' '));
      } else if (Array.isArray(value)) {
        for (const item of value) addValues(values, item);
      } else if (value && typeof value === 'object') {
        for (const item of Object.values(value)) addValues(values, item);
      }
    };
    return entriesWithData.filter((item) => {
      const values = [];
      addValues(values, item.name);
      addValues(values, item.data);
      return values.some((value) => value.includes(term));
    });
  })()`;

/** Reemplaza el filtro original por búsqueda por título/campos normalizada. */
export function patchKeystaticCollectionSearch(code: string): string {
  if (!code.includes(KEYSTATIC_SEARCH_TARGET)) return code;
  return code.replace(KEYSTATIC_SEARCH_TARGET, () => PATCHED_FILTER);
}
