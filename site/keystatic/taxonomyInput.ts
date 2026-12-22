/**
 * site/keystatic/taxonomyInput.ts — input React del campo de taxonomía con
 * modal para agregar/quitar valores (lista global, uso y bloqueo en uso).
 */
import { createElement, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import {
  selectedValues,
  type CategoryOption,
  type TaxonomyInputProps,
  type TaxonomyUiConfig,
} from './taxonomyConfig.ts';

const h = createElement;

export function TaxonomyInput(props: TaxonomyInputProps) {
  const { config } = props;
  const selected = selectedValues(config, props.value);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [items, setItems] = useState<CategoryOption[]>(
    config.defaults.map((item) => ({ ...item })),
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
    const found = items.find((item) => item.value === value);
    return found ? found.label : config.formatLabel(value);
  };

  const normalizeList = (raw: unknown): CategoryOption[] | null => {
    if (!Array.isArray(raw) || raw.length === 0) return null;
    const out: CategoryOption[] = [];
    const seen = new Set<string>();
    for (const entry of raw) {
      if (!entry || typeof entry !== 'object') return null;
      const value = (entry as { value?: unknown }).value;
      const label = (entry as { label?: unknown }).label;
      if (typeof value !== 'string' || typeof label !== 'string') return null;
      if (!config.slugPattern.test(value) || !label.trim() || seen.has(value)) return null;
      seen.add(value);
      out.push({ value, label: label.trim() });
    }
    return out;
  };

  const openModal = async () => {
    setOpen(true);
    setError('');
    setFormError('');
    setNewLabel('');
    setDraft([...selected]);
    setLoading(true);
    try {
      const response = await fetch(`/api/keystatic/${config.endpoint}`, {
        cache: 'no-store',
        headers: { 'no-cors': '1', accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as {
        categories?: unknown;
        families?: unknown;
        usage?: Record<string, number>;
      };
      const raw = config.endpoint === 'families' ? data.families : data.categories;
      const list = normalizeList(raw) ?? config.defaults;
      setItems(list.map((item) => ({ ...item })));
      setSavedJson(JSON.stringify(list));
      setUsage(data.usage && typeof data.usage === 'object' ? data.usage : {});
    } catch {
      setError('No se pudieron cargar los datos. Probá de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const select = (value: string) => {
    if (config.multiple) {
      setDraft((current) =>
        current.includes(value)
          ? current.filter((item) => item !== value)
          : [...current, value],
      );
    } else {
      setDraft([value]);
    }
  };

  const addItem = () => {
    const labelValue = newLabel.trim();
    if (!labelValue) return;
    const value = config.slugify(labelValue);
    if (!value) {
      setFormError('El nombre no es válido.');
      return;
    }
    if (items.some((item) => item.value === value)) {
      setFormError(`Ya existe una ${config.noun} con ese nombre.`);
      return;
    }
    setItems((current) => [...current, { value, label: labelValue }]);
    if (config.multiple) {
      setDraft((current) => (current.includes(value) ? current : [...current, value]));
    } else {
      setDraft([value]);
    }
    setNewLabel('');
    setFormError('');
  };

  const removeItem = (item: CategoryOption) => {
    const count = usage[item.value] ?? 0;
    if (count > 0) {
      setFormError(
        `«${item.label}» está en uso en ${count} entradas; reasignalas antes de quitarla.`,
      );
      return;
    }
    const remaining = items.filter((entry) => entry.value !== item.value);
    setItems(remaining);
    if (config.multiple) {
      setDraft((current) => current.filter((value) => value !== item.value));
    } else {
      setDraft((current) =>
        current[0] === item.value ? (remaining[0] ? [remaining[0].value] : []) : current,
      );
    }
    setFormError('');
  };

  const save = async () => {
    if (!config.multiple && draft.length !== 1) {
      setFormError(`Elegí una ${config.noun}.`);
      return;
    }
    setSaving(true);
    setError('');
    setFormError('');
    try {
      if (JSON.stringify(items) !== savedJson) {
        const response = await fetch(`/api/keystatic/${config.endpoint}`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'no-cors': '1',
            accept: 'application/json',
          },
          body: JSON.stringify({ [config.endpoint]: items }),
        });
        const data = (await response.json().catch(() => null)) as {
          error?: string;
          inUse?: Array<{ label?: string; count?: number }>;
          message?: string;
        } | null;
        if (!response.ok) {
          if (response.status === 409 && data?.error === 'item-in-use') {
            const detail = (data.inUse ?? [])
              .map((item) => `${item.label ?? config.noun} (${item.count ?? 0})`)
              .join(', ');
            throw new Error(`No se puede quitar una ${config.noun} en uso: ${detail}`);
          }
          throw new Error(data?.message || `No se pudo guardar (HTTP ${response.status}).`);
        }
        setSavedJson(JSON.stringify(items));
      }
      props.onChange(config.multiple ? draft : draft[0]);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la lista.');
    } finally {
      setSaving(false);
    }
  };

  const legacy = draft
    .filter((value) => !items.some((item) => item.value === value))
    .map((value) => ({ value, label: config.formatLabel(value) }));

  const checkedControl = (value: string) =>
    h('input', {
      type: config.multiple ? 'checkbox' : 'radio',
      name: config.multiple ? undefined : `prx-${config.endpoint}`,
      checked: draft.includes(value),
      onChange: () => select(value),
    });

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
            'aria-label': `Administrar ${config.title.toLowerCase()}`,
          },
          h(
            'div',
            { className: 'prx-modal__head' },
            h('h2', { className: 'prx-modal__title' }, config.title),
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
            ? h('p', { className: 'prx-modal__loading' }, 'Cargando…')
            : h(
                'div',
                { className: 'prx-modal__body' },
                h(
                  'ul',
                  { className: 'prx-cats__list' },
                  items.map((item) => {
                    const count = usage[item.value] ?? 0;
                    return h(
                      'li',
                      { className: 'prx-cats__item', key: item.value },
                      h(
                        'label',
                        { className: 'prx-cats__check' },
                        checkedControl(item.value),
                        h('span', null, item.label),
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
                          onClick: () => removeItem(item),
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
                        checkedControl(item.value),
                        h('span', null, `${item.label} (${config.noun} anterior)`),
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
                    placeholder: `Nombre de la nueva ${config.noun}`,
                    value: newLabel,
                    onChange: (event: { currentTarget: { value: string } }) =>
                      setNewLabel(event.currentTarget.value),
                    onKeyDown: (event: { key: string; preventDefault: () => void }) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        addItem();
                      }
                    },
                  }),
                  h(
                    'button',
                    { type: 'button', className: 'prx-cats__btn', onClick: addItem },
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
              { type: 'button', className: 'prx-cats__btn', onClick: () => setOpen(false) },
              'Cancelar',
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'prx-cats__btn is-primary',
                disabled: loading || saving || (!config.multiple && draft.length !== 1),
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
    h('div', { className: 'prx-cats__label' }, config.label),
    h('p', { className: 'prx-cats__hint' }, config.description),
    h(
      'div',
      { className: 'prx-cats__selected' },
      selected.length > 0
        ? selected.map((value) =>
            h('span', { className: 'prx-cats__chip', key: value }, labelFor(value)),
          )
        : h(
            'span',
            { className: 'prx-cats__empty' },
            config.multiple ? 'Sin categorías' : `Sin ${config.noun}`,
          ),
    ),
    h(
      'button',
      { type: 'button', className: 'prx-cats__open', onClick: openModal },
      config.manageLabel,
    ),
    modal ? createPortal(modal, document.body) : null,
  );
}
