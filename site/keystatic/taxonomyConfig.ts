/**
 * site/keystatic/taxonomyConfig.ts — configuración UI de Categorías y Familia.
 */
import {
  DEFAULT_CATEGORIES,
  formatCategoryLabel,
  parseCategoryValues,
  slugifyCategory,
  SLUG_PATTERN,
  type CategoryOption,
} from '../src/lib/categories.ts';
import { DEFAULT_FAMILIES, formatFamilyLabel, FAMILY_SLUG_PATTERN } from '../src/lib/families.ts';
import type { TaxonomyOption } from '../src/lib/taxonomies.ts';

export type TaxonomyUiConfig = {
  endpoint: 'categories' | 'families';
  label: string;
  description: string;
  noun: string;
  title: string;
  manageLabel: string;
  multiple: boolean;
  defaults: readonly CategoryOption[];
  defaultValue: string | readonly string[];
  formatLabel: (value: string) => string;
  slugify: (label: string) => string;
  slugPattern: RegExp;
};

export const CATEGORIES_CONFIG: TaxonomyUiConfig = {
  endpoint: 'categories',
  label: 'Categorías',
  description: 'Elegí una o varias; se muestran como chips en la tarjeta.',
  noun: 'categoría',
  title: 'Categorías',
  manageLabel: 'Administrar categorías',
  multiple: true,
  defaults: DEFAULT_CATEGORIES,
  defaultValue: [],
  formatLabel: formatCategoryLabel,
  slugify: slugifyCategory,
  slugPattern: SLUG_PATTERN,
};

export const FAMILIES_CONFIG: TaxonomyUiConfig = {
  endpoint: 'families',
  label: 'Familia',
  description: 'Elegí una; tocá el botón para agregar o quitar familias.',
  noun: 'familia',
  title: 'Familias',
  manageLabel: 'Administrar familias',
  multiple: false,
  defaults: DEFAULT_FAMILIES,
  defaultValue: 'otros',
  formatLabel: formatFamilyLabel,
  slugify: slugifyCategory,
  slugPattern: FAMILY_SLUG_PATTERN,
};


export type TaxonomyInputProps = {
  value: string | readonly string[] | null;
  onChange: (value: string | string[]) => void;
  config: TaxonomyUiConfig;
};

export type { CategoryOption, TaxonomyOption };

export function selectedValues(config: TaxonomyUiConfig, value: TaxonomyInputProps['value']): string[] {
  if (config.multiple) return parseCategoryValues(value);
  return typeof value === 'string' && value.trim() ? [value.trim()] : [];
}
