// site/src/lib/postsNewEntry.test.mjs — formulario de artículo limpio:
// autoría visible y metadatos de la migración ocultos pero preservados.
// Run: node --test site/src/lib/postsNewEntry.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import config from '../../keystatic.config.ts';

const schema = config.collections.posts.schema;

const acceptsEmpty = (field) => {
  const parsed = field.parse(undefined, undefined);
  assert.doesNotThrow(() => field.validate(parsed, undefined));
};

describe('posts: metadatos de WordPress ocultos y opcionales', () => {
  for (const key of ['id', 'sourceUrl', 'originUrl', 'originCategories', 'videoId', 'thumbnailAlt', 'excerpt']) {
    it(`${key}: no se muestra en el formulario y un post nuevo lo omite`, () => {
      const field = schema[key];
      assert.equal(field.Input({ value: null, autoFocus: false, forceValidation: false, onChange() {} }), null);
      const parsed = field.parse(undefined);
      assert.doesNotThrow(() => field.validate(parsed));
      const out = field.serialize(parsed);
      assert.equal(out.value, undefined);
    });
  }

  it('los metadatos existentes se preservan al guardar (round-trip)', () => {
    const id = schema.id;
    assert.deepEqual(id.serialize(id.parse(10172)).value, 10172);
    const source = schema.sourceUrl;
    assert.deepEqual(source.serialize(source.parse('https://x')).value, 'https://x');
    const originCats = schema.originCategories;
    assert.deepEqual(originCats.serialize(originCats.parse(['prixline'])).value, ['prixline']);
    const excerpt = schema.excerpt;
    assert.deepEqual(excerpt.serialize(excerpt.parse('Resumen existente')).value, 'Resumen existente');
  });
});

describe('posts: campos de autoría visibles', () => {
  it('slug sigue siendo obligatorio', () => {
    const parsed = schema.slug.parse(undefined, undefined);
    assert.throws(() => schema.slug.validate(parsed, undefined));
  });

  it('categorías es el campo dinámico compartido por las tres colecciones', () => {
    for (const name of ['posts', 'courses', 'pages']) {
      const field = config.collections[name].schema.categories;
      assert.ok(field, `${name}: falta el campo categories`);
      assert.deepEqual(field.parse(['empleo', 'cursos']), ['empleo', 'cursos']);
      assert.deepEqual(field.parse(['categoria-inventada']), ['categoria-inventada']);
      assert.deepEqual(field.parse(undefined), []);
      assert.equal(field.serialize([]).value, undefined);
      assert.deepEqual(field.serialize(['mi-nueva-categoria']).value, ['mi-nueva-categoria']);
      assert.doesNotThrow(() => field.validate(field.parse(['mi-nueva-categoria'])));
      assert.throws(() => field.validate(['Con Espacios']));
    }
  });

  it('destacar en portada es un solo campo con none y posiciones 1..6', () => {
    assert.equal(schema.featuredPosition.parse(undefined), 'none');
    for (const value of ['none', '1', '2', '3', '4', '5', '6']) {
      assert.equal(schema.featuredPosition.parse(value), value);
    }
    assert.throws(() => schema.featuredPosition.parse('7'));
    assert.equal(schema.featured, undefined);
    assert.equal(schema.featuredOrder, undefined);
  });
});
