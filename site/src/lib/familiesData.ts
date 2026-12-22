/**
 * site/src/lib/familiesData.ts — familias vigentes leídas de
 * `content/settings/families.json` en build (schema Astro y filtro /cursos/).
 */
import familiesJson from '../../../content/settings/families.json' with { type: 'json' };

import { DEFAULT_FAMILIES } from './families.ts';
import { formatLabel, normalizeTaxonomyOptions, type TaxonomyOption } from './taxonomies.ts';

export const FAMILY_OPTIONS: readonly TaxonomyOption[] =
  normalizeTaxonomyOptions(familiesJson, 'families') ?? DEFAULT_FAMILIES;

export const FAMILY_VALUES: string[] = FAMILY_OPTIONS.map((family) => family.value);

export const FAMILY_LABELS: Record<string, string> = Object.fromEntries(
  FAMILY_OPTIONS.map((family) => [family.value, family.label]),
);

export function familyLabelFor(value: string): string {
  return FAMILY_LABELS[value] ?? formatLabel(value);
}
