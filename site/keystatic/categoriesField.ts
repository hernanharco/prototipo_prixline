/**
 * site/keystatic/categoriesField.ts — campo Categorías con modal de gestión.
 *
 * Reemplaza al multiselect estático de 8 categorías: el Input muestra las
 * categorías elegidas y un botón que abre un modal con la lista global
 * (content/settings/categories.json), el número de entradas que usa cada una
 * y acciones para agregar o quitar. Quitar una categoría en uso está
 * bloqueado en la UI y también en la API del servidor.
 *
 * El valor guardado en frontmatter sigue siendo `string[]` de slugs (mismo
 * contrato que antes; omitido si queda vacío).
 */
import { createElement, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { BasicFormField } from '@keystatic/core';

import {
  DEFAULT_CATEGORIES,
  SLUG_PATTERN,
  formatCategoryLabel,
  normalizeCategories,
  parseCategoryValues,
  slugifyCategory,
  type CategoryOption,
} from '../src/lib/categories.ts';

const h = createElement;

type CategoriesInputProps = {
  value: readonly string[] | null;
  onChange: (value: string[]) => void;
  autoFocus?: boolean;
  forceValidation?: boolean;
};

type FieldOptions = {
  label?: string;
  description?: string;
};

function createCategoriesField(options: FieldOptions = {}) {
  const label = options.label ?? 'Categorías';
  const description =
    options.description ?? 'Elegí una o varias; se muestran como chips en la tarjeta.';

  function CategoriesInput(props: CategoriesInputProps) {
    const selected = parseCategoryValues(props.value);
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [formError, setFormError] = useState('');
    const [categories, setCategories] = useState<CategoryOption[]>(
      DEFAULT_CATEGORIES.map((category) => ({ ...category })),
    );
    const [savedJson, setSavedJson] = useState('');
    const [usage, setUsage] = useState<Record<string, number>>({});
    const [draft, setDraft] = useState<string[]>([]);
    const [newLabel, setNewLabel] = useState('');

    useEffect(() => {
      if (!open) return;
      const onKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape') setOpen(false);
      };
      document.addEventListener('keydown', onKey);
      return () => document.removeEventListener('keydown', onKey);
    }, [open]);

    const labelFor = (value: string): string => {
      const found = categories.find((category) => category.value === value);
      return found ? found.label : formatCategoryLabel(value);
    };

    const openModal = async () => {
      setOpen(true);
      setError('');
      setFormError('');
      setNewLabel('');
      setDraft([...selected]);
      setLoading(true);
      try {
        const response = await fetch('/api/keystatic/categories', {
          cache: 'no-store',
          headers: { 'no-cors': '1', accept: 'application/json' },
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = (await response.json()) as {
          categories?: unknown;
          usage?: Record<string, number>;
        };
        const list = normalizeCategories(data.categories) ?? DEFAULT_CATEGORIES;
        setCategories(list.map((category) => ({ ...category })));
        setSavedJson(JSON.stringify(list));
        setUsage(data.usage && typeof data.usage === 'object' ? data.usage : {});
      } catch {
        setError('No se pudieron cargar las categorías. Probá de nuevo.');
      } finally {
        setLoading(false);
      }
    };

    const toggle = (value: string) => {
      setDraft((current) =>
        current.includes(value)
          ? current.filter((item) => item !== value)
          : [...current, value],
      );
    };

    const addCategory = () => {
      const labelValue = newLabel.trim();
      if (!labelValue) return;
      const value = slugifyCategory(labelValue);
      if (!value) {
        setFormError('El nombre no es válido.');
        return;
      }
      if (categories.some((category) => category.value === value)) {
        setFormError('Ya existe una categoría con ese nombre.');
        return;
      }
      setCategories((current) => [...current, { value, label: labelValue }]);
      setDraft((current) => (current.includes(value) ? current : [...current, value]));
      setNewLabel('');
      setFormError('');
    };

    const removeCategory = (category: CategoryOption) => {
      const count = usage[category.value] ?? 0;
      if (count > 0) {
        setFormError(`«${category.label}» está en uso en ${count} entradas; reasignalas antes de quitarla.`);
        return;
      }
      setCategories((current) => current.filter((item) => item.value !== category.value));
      setDraft((current) => current.filter((item) => item !== category.value));
      setFormError('');
    };

    const save = async () => {
      setSaving(true);
      setError('');
      setFormError('');
      try {
        if (JSON.stringify(categories) !== savedJson) {
          const response = await fetch('/api/keystatic/categories', {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'no-cors': '1',
              accept: 'application/json',
            },
            body: JSON.stringify({ categories }),
          });
          const data = (await response.json().catch(() => null)) as {
            error?: string;
            inUse?: Array<{ label?: string; count?: number }>;
            message?: string;
          } | null;
          if (!response.ok) {
            if (response.status === 409 && data?.error === 'category-in-use') {
              const detail = (data.inUse ?? [])
                .map((item) => `${item.label ?? 'categoría'} (${item.count ?? 0})`)
                .join(', ');
              throw new Error(`No se puede quitar una categoría en uso: ${detail}`);
            }
            throw new Error(data?.message || `No se pudo guardar (HTTP ${response.status}).`);
          }
          setSavedJson(JSON.stringify(categories));
        }
        props.onChange(draft);
        setOpen(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudo guardar la lista.');
      } finally {
        setSaving(false);
      }
    };

    const legacy = draft
      .filter((value) => !categories.some((category) => category.value === value))
      .map((value) => ({ value, label: formatCategoryLabel(value), legacy: true }));

    const modal = open
      ? h(
          'div',
          {
            className: 'prx-modal',
            role: 'presentation',
            onMouseDown: (event: { target: unknown; currentTarget: unknown }) => {
              if (event.target === event.currentTarget) setOpen(false);
            },
          },
          h(
            'div',
            {
              className: 'prx-modal__card',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-label': 'Administrar categorías',
            },
            h(
              'div',
              { className: 'prx-modal__head' },
              h('h2', { className: 'prx-modal__title' }, 'Categorías'),
              h(
                'button',
                {
                  type: 'button',
                  className: 'prx-modal__close',
                  'aria-label': 'Cerrar',
                  onClick: () => setOpen(false),
                },
                '×',
              ),
            ),
            error ? h('p', { className: 'prx-modal__error' }, error) : null,
            loading
              ? h('p', { className: 'prx-modal__loading' }, 'Cargando categorías…')
              : h(
                  'div',
                  { className: 'prx-modal__body' },
                  h(
                    'ul',
                    { className: 'prx-cats__list' },
                    categories.map((category) => {
                      const count = usage[category.value] ?? 0;
                      return h(
                        'li',
                        { className: 'prx-cats__item', key: category.value },
                        h(
                          'label',
                          { className: 'prx-cats__check' },
                          h('input', {
                            type: 'checkbox',
                            checked: draft.includes(category.value),
                            onChange: () => toggle(category.value),
                          }),
                          h('span', null, category.label),
                        ),
                        h(
                          'span',
                          {
                            className: count > 0 ? 'prx-cats__usage is-used' : 'prx-cats__usage',
                          },
                          `${count} en uso`,
                        ),
                        h(
                          'button',
                          {
                            type: 'button',
                            className: 'prx-cats__remove',
                            disabled: count > 0,
                            title:
                              count > 0
                                ? `En uso en ${count} entradas: no se puede quitar`
                                : 'Quitar de la lista',
                            onClick: () => removeCategory(category),
                          },
                          'Quitar',
                        ),
                      );
                    }),
                    legacy.map((item) =>
                      h(
                        'li',
                        { className: 'prx-cats__item is-legacy', key: `legacy-${item.value}` },
                        h(
                          'label',
                          { className: 'prx-cats__check' },
                          h('input', {
                            type: 'checkbox',
                            checked: draft.includes(item.value),
                            onChange: () => toggle(item.value),
                          }),
                          h('span', null, `${item.label} (categoría anterior)`),
                        ),
                      ),
                    ),
                  ),
                  h(
                    'div',
                    { className: 'prx-cats__add' },
                    h('input', {
                      type: 'text',
                      className: 'prx-cats__input',
                      placeholder: 'Nombre de la nueva categoría',
                      value: newLabel,
                      onChange: (event: { currentTarget: { value: string } }) =>
                        setNewLabel(event.currentTarget.value),
                      onKeyDown: (event: { key: string; preventDefault: () => void }) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          addCategory();
                        }
                      },
                    }),
                    h(
                      'button',
                      { type: 'button', className: 'prx-cats__btn', onClick: addCategory },
                      'Agregar',
                    ),
                  ),
                  formError ? h('p', { className: 'prx-modal__error' }, formError) : null,
                ),
            h(
              'div',
              { className: 'prx-modal__foot' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'prx-cats__btn',
                  onClick: () => setOpen(false),
                },
                'Cancelar',
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'prx-cats__btn is-primary',
                  disabled: loading || saving,
                  onClick: save,
                },
                saving ? 'Guardando…' : 'Guardar',
              ),
            ),
          ),
        )
      : null;

    return h(
      'div',
      { className: 'prx-cats' },
      h('div', { className: 'prx-cats__label' }, label),
      h('p', { className: 'prx-cats__hint' }, description),
      h(
        'div',
        { className: 'prx-cats__selected' },
        selected.length > 0
          ? selected.map((value) =>
              h('span', { className: 'prx-cats__chip', key: value }, labelFor(value)),
            )
          : h('span', { className: 'prx-cats__empty' }, 'Sin categorías'),
      ),
      h(
        'button',
        { type: 'button', className: 'prx-cats__open', onClick: openModal },
        'Administrar categorías',
      ),
      modal ? createPortal(modal, document.body) : null,
    );
  }

  return {
    kind: 'form',
    label,
    Input(props: CategoriesInputProps) {
      return h(CategoriesInput, props);
    },
    defaultValue() {
      return [];
    },
    parse(value: unknown) {
      return parseCategoryValues(value);
    },
    serialize(value: unknown) {
      const list = parseCategoryValues(value);
      return { value: list.length > 0 ? list : undefined };
    },
    validate(value: unknown) {
      const list = parseCategoryValues(value);
      for (const item of list) {
        if (!SLUG_PATTERN.test(item)) throw new Error(`Categoría inválida: ${item}`);
      }
      return list;
    },
    reader: {
      parse(value: unknown) {
        return parseCategoryValues(value);
      },
    },
  } as BasicFormField<string[], string[], string[]>;
}

export function categoriesField(options: FieldOptions = {}) {
  return createCategoriesField(options);
}
