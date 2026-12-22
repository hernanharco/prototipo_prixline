// site/src/lib/collectionColumns.test.mjs
// La columna Slug de Keystatic ya muestra el nombre de archivo (slugField);
// no hay que repetir el campo `slug` en `columns` (aparecía vacío).
// Run: node --test site/src/lib/collectionColumns.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import config from '../../keystatic.config.ts';

describe('columnas de las colecciones', () => {
  for (const name of ['posts', 'courses', 'pages']) {
    it(`${name}: no duplica slugField en columns`, () => {
      const collection = config.collections[name];
      const columns = collection.columns ?? [];
      assert.ok(!columns.includes(collection.slugField));
      assert.ok(columns.includes('title'));
    });
  }
});
