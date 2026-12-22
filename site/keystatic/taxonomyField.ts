/**
 * site/keystatic/taxonomyField.ts — campos Keystatic de Categorías (múltiple)
 * y Familia (única), con modal de administración compartido.
 */
import { createElement } from 'react';
import type { BasicFormField } from '@keystatic/core';

import { parseCategoryValues } from '../src/lib/categories.ts';
import {
  CATEGORIES_CONFIG,
  FAMILIES_CONFIG,
  type TaxonomyUiConfig,
} from './taxonomyConfig.ts';
import { TaxonomyInput } from './taxonomyInput.ts';

const h = createElement;

function createField(config: TaxonomyUiConfig): BasicFormField<any, any, any> {
  const parseValue = (value: unknown): string | string[] => {
    if (config.multiple) return parseCategoryValues(value);
    if (typeof value === 'string' && value.trim()) return value.trim();
    return String(config.defaultValue);
  };
  return {
    kind: 'form',
    label: config.label,
    Input(props: { value: string | readonly string[] | null; onChange: (value: any) => void }) {
      return h(TaxonomyInput, { value: props.value, onChange: props.onChange, config });
    },
    defaultValue() {
      return config.defaultValue;
    },
    parse(value: unknown) {
      return parseValue(value);
    },
    serialize(value: unknown) {
      const parsed = parseValue(value);
      if (Array.isArray(parsed)) return { value: parsed.length > 0 ? parsed : undefined };
      return { value: parsed || undefined };
    },
    validate(value: unknown) {
      const parsed = parseValue(value);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of list) {
        if (!item || !config.slugPattern.test(item)) {
          throw new Error(
            `${config.noun[0].toUpperCase()}${config.noun.slice(1)} inválida: ${item}`,
          );
        }
      }
      return parsed;
    },
    reader: {
      parse(value: unknown) {
        return parseValue(value);
      },
    },
  };
}

export function categoriesField(): BasicFormField<string[], string[], string[]> {
  return createField(CATEGORIES_CONFIG) as BasicFormField<string[], string[], string[]>;
}

export function familiesField(): BasicFormField<string, string, string> {
  return createField(FAMILIES_CONFIG) as BasicFormField<string, string, string>;
}
