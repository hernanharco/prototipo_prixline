/**
 * site/src/lib/categories.ts — taxonomía de categorías editable desde el CMS.
 *
 * La lista vive en `content/settings/categories.json` (fuente única para
 * Entradas del blog, Cursos y Páginas). Cada categoría tiene un `value`
 * estable (slug que se guarda en el frontmatter) y un `label` visible.
 * El modal del campo Categorías agrega/quita entradas de esta lista; la API
 * del servidor impide quitar una categoría que alguna entrada usa.
 */

export type CategoryOption = {
  value: string;
  label: string;
};

export const CATEGORIES_PATH = 'content/settings/categories.json';

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const DEFAULT_CATEGORIES: readonly CategoryOption[] = [
  { value: 'empleo', label: 'Empleo' },
  { value: 'formacion', label: 'Formación' },
  { value: 'practicas', label: 'Prácticas' },
  { value: 'opiniones', label: 'Opiniones' },
  { value: 'recursos', label: 'Recursos' },
  { value: 'cursos', label: 'Cursos' },
  { value: 'migracion', label: 'Migración' },
  { value: 'sin-categoria', label: 'Sin categoría' },
];

/** Convierte un nombre legible en slug estable para frontmatter. */
export function slugifyCategory(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Label de respaldo para valores viejos o sin definición en la lista. */
export function formatCategoryLabel(value: string): string {
  const text = value.replace(/-/g, ' ').trim();
  if (!text) return value;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Lista de valores del frontmatter (tolera undefined/valores raros). */
export function parseCategoryValues(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const raw of value) {
    if (typeof raw !== 'string') continue;
    const value = raw.trim();
    if (value && !out.includes(value)) out.push(value);
  }
  return out;
}

/** Valida/normaliza la lista global del JSON; `null` si es inválida. */
export function normalizeCategories(input: unknown): CategoryOption[] | null {
  const raw = Array.isArray(input)
    ? input
    : input && typeof input === 'object' && Array.isArray((input as { categories?: unknown }).categories)
      ? (input as { categories: unknown[] }).categories
      : null;
  if (!raw || raw.length === 0) return null;
  const out: CategoryOption[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const value = (item as { value?: unknown }).value;
    const label = (item as { label?: unknown }).label;
    if (typeof value !== 'string' || typeof label !== 'string') return null;
    const cleanValue = value.trim();
    const cleanLabel = label.trim();
    if (!SLUG_PATTERN.test(cleanValue) || !cleanLabel || seen.has(cleanValue)) return null;
    seen.add(cleanValue);
    out.push({ value: cleanValue, label: cleanLabel });
  }
  return out;
}

/** Lee el JSON de categorías tolerando ausencia/corrupción (fallback). */
export function parseCategoriesJson(text: string | null | undefined): CategoryOption[] {
  if (!text) return DEFAULT_CATEGORIES.map((category) => ({ ...category }));
  try {
    const parsed = normalizeCategories(JSON.parse(text));
    return parsed ?? DEFAULT_CATEGORIES.map((category) => ({ ...category }));
  } catch {
    return DEFAULT_CATEGORIES.map((category) => ({ ...category }));
  }
}

export function serializeCategoriesJson(categories: readonly CategoryOption[]): string {
  return JSON.stringify({ categories }, null, 2) + '\n';
}

/** Extrae `categories` del frontmatter YAML de una entrada markdown. */
export function parseCategoriesFromMarkdown(markdown: string): string[] {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(markdown);
  if (!match) return [];
  const lines = match[1].split(/\r?\n/);
  let index = -1;
  for (let i = 0; i < lines.length; i += 1) {
    if (/^categories\s*:/.test(lines[i])) {
      index = i;
      break;
    }
  }
  if (index === -1) return [];
  const strip = (raw: string): string => {
    let value = raw.trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    return value.trim();
  };
  const rest = lines[index].replace(/^categories\s*:/, '').trim();
  const values: string[] = [];
  if (rest.startsWith('[') && rest.endsWith(']')) {
    const inner = rest.slice(1, -1).trim();
    if (inner) {
      for (const part of inner.split(',')) {
        const value = strip(part);
        if (value) values.push(value);
      }
    }
  } else if (rest) {
    const value = strip(rest);
    if (value) values.push(value);
  } else {
    for (let i = index + 1; i < lines.length; i += 1) {
      const line = lines[i];
      if (!line.trim()) continue;
      const item = /^\s*-\s+(.*)$/.exec(line) || /^-\s+(.*)$/.exec(line);
      if (!item) break;
      const value = strip(item[1]);
      if (value) values.push(value);
    }
  }
  return parseCategoryValues(values);
}

/** Cuenta en cuántas entradas se usa cada categoría (una vez por entrada). */
export function countCategoryUsage(markdownFiles: Iterable<string>): Record<string, number> {
  const usage: Record<string, number> = {};
  for (const markdown of markdownFiles) {
    for (const value of parseCategoriesFromMarkdown(markdown)) {
      usage[value] = (usage[value] ?? 0) + 1;
    }
  }
  return usage;
}
