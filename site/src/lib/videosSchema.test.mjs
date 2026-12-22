// site/src/lib/videosSchema.test.mjs — schema del singleton `videos`:
// `featuredPosition` por vídeo ('none' | '1'..'3') y metadatos técnicos
// ocultos pero preservados al guardar (S4/S6 de odd/tasks/prixline-videos-sync.md).
// Run: node --test site/src/lib/videosSchema.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import config from '../../keystatic.config.ts';

const schema = config.singletons.videos.schema;
// El campo de la lista es un objeto con un subcampo por clave real del JSON
// (Keystatic borra al guardar toda clave no mapeada en el objeto).
const element = schema.videos.element;

describe('videos: featuredPosition por vídeo', () => {
  const field = element.fields.featuredPosition;

  it('acepta none y las posiciones 1..3, con default none', () => {
    assert.ok(field, 'falta el campo featuredPosition en el objeto vídeo');
    assert.equal(field.parse(undefined), 'none');
    for (const value of ['none', '1', '2', '3']) {
      assert.equal(field.parse(value), value);
      assert.doesNotThrow(() => field.validate(field.parse(value)));
      assert.deepEqual(field.serialize(field.parse(value)), { value });
    }
  });

  it('rechaza un valor inválido como 4', () => {
    assert.throws(() => field.parse('4'));
    assert.throws(() => field.parse('99'));
    assert.throws(() => field.parse(1));
  });

  it('el objeto vídeo mapea todas las claves reales del JSON', () => {
    assert.deepEqual(Object.keys(element.fields).sort(), [
      'featuredPosition',
      'publishedAt',
      'thumbnail',
      'title',
      'url',
      'videoId',
    ]);
  });

  it('un vídeo completo (con featuredPosition) pasa por todos los campos', () => {
    const entry = {
      videoId: 'Tv1ISJtKRno',
      title: 'Ejemplo de vídeo',
      publishedAt: '2026-10-03T08:46:19.000Z',
      thumbnail: 'https://i.ytimg.com/vi/Tv1ISJtKRno/hqdefault.jpg',
      url: 'https://www.youtube.com/watch?v=Tv1ISJtKRno',
      featuredPosition: '2',
    };
    for (const [key, subfield] of Object.entries(element.fields)) {
      const parsed = subfield.parse(entry[key]);
      assert.doesNotThrow(() => subfield.validate(parsed), `campo ${key}`);
    }
    // Round-trip de la selección de portada.
    const featured = element.fields.featuredPosition;
    assert.deepEqual(featured.serialize(featured.parse(entry.featuredPosition)), {
      value: '2',
    });
  });
});

describe('videos: metadatos de la sincronización ocultos y preservados', () => {
  for (const key of ['channelId', 'sourceUrl', 'fetchedAt']) {
    it(`${key}: fields.ignored() — no se muestra, un valor nuevo queda vacío`, () => {
      const field = schema[key];
      assert.equal(
        field.Input({ value: null, autoFocus: false, forceValidation: false, onChange() {} }),
        null,
      );
      const parsed = field.parse(undefined);
      assert.doesNotThrow(() => field.validate(parsed));
      assert.equal(field.serialize(parsed).value, undefined);
    });

    it(`${key}: el valor existente se preserva al guardar (round-trip)`, () => {
      const field = schema[key];
      const existing = key === 'fetchedAt' ? '2026-10-03T13:20:04.016Z' : 'valor-previo';
      assert.equal(field.serialize(field.parse(existing)).value, existing);
    });
  }
});
