// site/src/lib/categories.test.mjs
// Taxonomía editable: slugs, normalización del JSON global y parsing/uso de
// `categories` en el frontmatter de las entradas.
// Run: node --test site/src/lib/categories.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_CATEGORIES,
  countCategoryUsage,
  formatCategoryLabel,
  normalizeCategories,
  parseCategoriesFromMarkdown,
  parseCategoriesJson,
  serializeCategoriesJson,
  slugifyCategory,
} from './categories.ts';

describe('slugifyCategory / formatCategoryLabel', () => {
  it('genera slugs estables sin acentos ni símbolos', () => {
    assert.equal(slugifyCategory('Formación y empleo'), 'formacion-y-empleo');
    assert.equal(slugifyCategory('  Ofertas  2026!! '), 'ofertas-2026');
    assert.equal(slugifyCategory('???'), '');
  });

  it('formatea un valor como label legible de respaldo', () => {
    assert.equal(formatCategoryLabel('sin-categoria'), 'Sin categoria');
    assert.equal(formatCategoryLabel('empleo'), 'Empleo');
  });
});

describe('lista global de categorías', () => {
  it('incluye las 8 categorías actuales con label', () => {
    assert.equal(DEFAULT_CATEGORIES.length, 8);
    assert.deepEqual(
      DEFAULT_CATEGORIES.map((c) => c.value),
      ['empleo', 'formacion', 'practicas', 'opiniones', 'recursos', 'cursos', 'migracion', 'sin-categoria'],
    );
    assert.equal(DEFAULT_CATEGORIES.find((c) => c.value === 'formacion').label, 'Formación');
  });

  it('normaliza una lista válida y rechaza duplicados o valores inválidos', () => {
    const ok = normalizeCategories({
      categories: [
        { value: 'empleo', label: ' Empleo ' },
        { value: 'ofertas-2026', label: 'Ofertas 2026' },
      ],
    });
    assert.deepEqual(ok, [
      { value: 'empleo', label: 'Empleo' },
      { value: 'ofertas-2026', label: 'Ofertas 2026' },
    ]);
    assert.equal(
      normalizeCategories({ categories: [{ value: 'empleo', label: 'A' }, { value: 'empleo', label: 'B' }] }),
      null,
    );
    assert.equal(normalizeCategories({ categories: [{ value: 'Con Espacios', label: 'X' }] }), null);
    assert.equal(normalizeCategories({ categories: [] }), null);
    assert.equal(normalizeCategories('nope'), null);
  });

  it('parsea el JSON y cae a las categorías por defecto si falta o está roto', () => {
    const text = serializeCategoriesJson([{ value: 'nueva', label: 'Nueva' }]);
    assert.deepEqual(parseCategoriesJson(text), [{ value: 'nueva', label: 'Nueva' }]);
    assert.deepEqual(parseCategoriesJson(null), DEFAULT_CATEGORIES);
    assert.deepEqual(parseCategoriesJson('{roto'), DEFAULT_CATEGORIES);
  });
});

describe('parseCategoriesFromMarkdown / countCategoryUsage', () => {
  it('lee listas en bloque, entre comillas o inline del frontmatter', () => {
    const block = '---\ntitle: "x"\ncategories:\n  - "empleo"\n  - formacion\n---\n<p>cuerpo</p>';
    assert.deepEqual(parseCategoriesFromMarkdown(block), ['empleo', 'formacion']);
    const inline = '---\ntitle: x\ncategories: [empleo, "sin-categoria"]\n---\n';
    assert.deepEqual(parseCategoriesFromMarkdown(inline), ['empleo', 'sin-categoria']);
    assert.deepEqual(parseCategoriesFromMarkdown('---\ntitle: x\n---\n'), []);
    assert.deepEqual(parseCategoriesFromMarkdown('sin frontmatter'), []);
  });

  it('cuenta una vez por entrada y suma todas las secciones', () => {
    const files = [
      '---\ncategories:\n  - empleo\n  - cursos\n---\n',
      '---\ncategories: [empleo, empleo]\n---\n',
      '---\ncategories:\n  - formacion\n---\n',
    ];
    assert.deepEqual(countCategoryUsage(files), { empleo: 2, cursos: 1, formacion: 1 });
  });
});
