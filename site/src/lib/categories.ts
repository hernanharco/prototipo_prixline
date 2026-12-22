/**
 * site/src/lib/categories.ts — taxonomía de categorías editable desde el CMS.
 *
 * La lista vive en `content/settings/categories.json` (fuente única para
 * Entradas del blog, Cursos y Páginas). Los helpers genéricos están en
 * `taxonomies.ts`.
 */
import {
  countFieldUsage,
  formatLabel,
  normalizeTaxonomyOptions,
  parseMultivalueFieldFromMarkdown,
  parseTaxonomyJson,
  parseTaxonomyValues,
  serializeTaxonomyJson,
  slugifyLabel,
  TAXONOMY_SLUG_PATTERN,
  type TaxonomyOption,
} from './taxonomies.ts';

export type CategoryOption = TaxonomyOption;

export const CATEGORIES_PATH = 'content/settings/categories.json';
export const CATEGORIES_KEY = 'categories';
export const SLUG_PATTERN = TAXONOMY_SLUG_PATTERN;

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

export function slugifyCategory(label: string): string {
  return slugifyLabel(label);
}

export function formatCategoryLabel(value: string): string {
  return formatLabel(value);
}

export function parseCategoryValues(value: unknown): string[] {
  return parseTaxonomyValues(value);
}

export function normalizeCategories(input: unknown): CategoryOption[] | null {
  return normalizeTaxonomyOptions(input, CATEGORIES_KEY);
}

export function parseCategoriesJson(text: string | null | undefined): CategoryOption[] {
  return parseTaxonomyJson(text, CATEGORIES_KEY, DEFAULT_CATEGORIES);
}

export function serializeCategoriesJson(categories: readonly CategoryOption[]): string {
  return serializeTaxonomyJson(CATEGORIES_KEY, categories);
}

export function parseCategoriesFromMarkdown(markdown: string): string[] {
  return parseMultivalueFieldFromMarkdown(markdown, CATEGORIES_KEY);
}

export function countCategoryUsage(markdownFiles: Iterable<string>): Record<string, number> {
  return countFieldUsage(markdownFiles, CATEGORIES_KEY, true);
}
