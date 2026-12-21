/**
 * site/src/lib/keystaticContentPaths.ts — fase prixline-cms-server-api (S2/S3)
 *
 * Directorios que el admin puede leer/escribir y filtro del árbol de GitHub al
 * contrato de Keystatic en modo local. Replica `getAllowedDirectories` de
 * @keystatic/core (colecciones + singletons + directorio de imágenes), pero
 * con validación estricta de path (sin `\`, `.`, `..`, absolutos ni prefijos
 * trampa como `content/posts-otro`).
 */

export const ALLOWED_DIRECTORIES = [
  'content/posts',
  'content/courses',
  'content/pages',
  'content/settings',
  'site/public/media/uploads',
] as const;

function isCleanPath(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0) return false;
  if (value.includes('\\') || value.startsWith('/')) return false;
  return value.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..');
}

/** Archivo concreto dentro de un directorio permitido (para blob/update). */
export function isAllowedFilePath(filepath: unknown): filepath is string {
  return (
    isCleanPath(filepath) &&
    ALLOWED_DIRECTORIES.some((directory) => filepath.startsWith(`${directory}/`))
  );
}

/** El propio directorio permitido o cualquier descendiente (filtro de árbol). */
export function isAllowedTreePath(path: unknown): path is string {
  return (
    isCleanPath(path) &&
    ALLOWED_DIRECTORIES.some((directory) => path === directory || path.startsWith(`${directory}/`))
  );
}

/** Directorio ancestro necesario para colgar los directorios permitidos. */
export function isAllowedTreeAncestor(path: unknown): path is string {
  return (
    isCleanPath(path) &&
    ALLOWED_DIRECTORIES.some((directory) => directory === path || directory.startsWith(`${path}/`))
  );
}

export interface TreeEntry {
  path: string;
  mode: string;
  type: 'blob' | 'tree';
  sha: string;
}

function isGithubTreeEntry(value: unknown): value is TreeEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.path === 'string' &&
    typeof entry.mode === 'string' &&
    typeof entry.sha === 'string' &&
    (entry.type === 'blob' || entry.type === 'tree')
  );
}

/**
 * Pasa un `tree` de GitHub (`git/trees?recursive=1`) al array de entries que
 * espera Keystatic: `{path, mode, type, sha}`, sólo directorios permitidos y
 * sus ancestros, sin duplicados y ordenado por profundidad para que cada
 * directorio padre aparezca antes que sus hijos (`treeEntriesToTreeNodes` del
 * cliente descarta huérfanos).
 */
export function selectTreeEntries(input: unknown): TreeEntry[] {
  if (!Array.isArray(input)) return [];
  const byPath = new Map<string, TreeEntry>();
  for (const raw of input) {
    if (!isGithubTreeEntry(raw)) continue;
    if (!isAllowedTreePath(raw.path) && !isAllowedTreeAncestor(raw.path)) continue;
    if (!byPath.has(raw.path)) {
      byPath.set(raw.path, { path: raw.path, mode: raw.mode, type: raw.type, sha: raw.sha });
    }
  }
  return [...byPath.values()].sort((a, b) => {
    const depthA = a.path.split('/').length;
    const depthB = b.path.split('/').length;
    if (depthA !== depthB) return depthA - depthB;
    return a.path < b.path ? -1 : a.path > b.path ? 1 : 0;
  });
}
