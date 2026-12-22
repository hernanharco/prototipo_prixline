/**
 * site/src/lib/families.ts — taxonomía de familias de Cursos editable desde
 * el CMS (`content/settings/families.json`). Lista inicial: las 13 familias
 * de `scripts/family-map.ts`.
 */
import { FAMILIES, FAMILY_LABELS } from '../../../scripts/family-map.ts';
import {
  formatLabel,
  normalizeTaxonomyOptions,
  parseScalarFieldFromMarkdown,
  parseTaxonomyJson,
  serializeTaxonomyJson,
  TAXONOMY_SLUG_PATTERN,
  type TaxonomyOption,
} from './taxonomies.ts';

export type FamilyOption = TaxonomyOption;

export const FAMILIES_PATH = 'content/settings/families.json';
export const FAMILIES_KEY = 'families';
export const DEFAULT_FAMILY = 'otros';
export const FAMILY_SLUG_PATTERN = TAXONOMY_SLUG_PATTERN;

export const DEFAULT_FAMILIES: readonly FamilyOption[] = FAMILIES.map((value) => ({
  value,
  label: FAMILY_LABELS[value],
}));

export function formatFamilyLabel(value: string): string {
  return formatLabel(value);
}

export function normalizeFamilies(input: unknown): FamilyOption[] | null {
  return normalizeTaxonomyOptions(input, FAMILIES_KEY);
}

export function parseFamiliesJson(text: string | null | undefined): FamilyOption[] {
  return parseTaxonomyJson(text, FAMILIES_KEY, DEFAULT_FAMILIES);
}

export function serializeFamiliesJson(families: readonly FamilyOption[]): string {
  return serializeTaxonomyJson(FAMILIES_KEY, families);
}

export function parseFamilyFromMarkdown(markdown: string): string[] {
  return parseScalarFieldFromMarkdown(markdown, 'family');
}
