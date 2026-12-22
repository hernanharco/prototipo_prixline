// site/src/lib/keystaticUiPatch.test.mjs
// Búsqueda de colecciones de Keystatic: además del slug, busca por título y
// campos de texto (sin distinguir mayúsculas, acentos ni guiones/espacios).
// Run: node --test site/src/lib/keystaticUiPatch.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import {
  KEYSTATIC_SEARCH_TARGET,
  patchKeystaticCollectionSearch,
} from './keystaticUiPatch.ts';

const SAMPLE = `function filter(entriesWithData, searchTerm) {
  return ${KEYSTATIC_SEARCH_TARGET};
}`;

function buildFilter() {
  const patched = patchKeystaticCollectionSearch(SAMPLE);
  assert.notEqual(patched, SAMPLE);
  const body = patched.slice(patched.indexOf('return ') + 'return '.length, patched.lastIndexOf(';'));
  return new Function('entriesWithData', 'searchTerm', `return (${body});`);
}

const ENTRIES = [
  {
    name: 'curso-de-liderazgo-y-motivacion',
    data: { title: 'CURSO DE LIDERAZGO Y MOTIVACION', family: 'gestion' },
  },
  {
    name: 'curso-de-formacion-en-ferreteria',
    data: { title: 'Formación en ferretería', family: 'industria' },
  },
  {
    name: 'otro-curso',
    data: { title: 'Atención al cliente', family: 'gestion' },
  },
];

describe('patchKeystaticCollectionSearch', () => {
  it('el bundle instalado contiene exactamente el filtro esperado', () => {
    const bundle = readFileSync(
      new URL('../../node_modules/@keystatic/core/dist/keystatic-core-ui.js', import.meta.url),
      'utf8',
    );
    assert.equal(bundle.split(KEYSTATIC_SEARCH_TARGET).length - 1, 1);
    assert.notEqual(patchKeystaticCollectionSearch(bundle), bundle);
  });

  it('un clic/búsqueda por título encuentra el curso aunque el slug use guiones', () => {
    const filter = buildFilter();
    const results = filter(ENTRIES, 'CURSO DE LIDERAZGO Y MOTIVACION');
    assert.deepEqual(results.map((item) => item.name), ['curso-de-liderazgo-y-motivacion']);
  });

  it('busca sin distinguir acentos, mayúsculas ni separadores', () => {
    const filter = buildFilter();
    assert.deepEqual(
      filter(ENTRIES, 'formacion en ferreteria').map((item) => item.name),
      ['curso-de-formacion-en-ferreteria'],
    );
    assert.deepEqual(
      filter(ENTRIES, 'de liderazgo').map((item) => item.name),
      ['curso-de-liderazgo-y-motivacion'],
    );
    assert.equal(filter(ENTRIES, '').length, 3);
    assert.equal(filter(ENTRIES, 'no existe').length, 0);
  });

  it('también encuentra por slug o por cualquier campo de texto', () => {
    const filter = buildFilter();
    assert.deepEqual(
      filter(ENTRIES, 'atencion').map((item) => item.name),
      ['otro-curso'],
    );
    assert.deepEqual(
      filter(ENTRIES, 'industria').map((item) => item.name),
      ['curso-de-formacion-en-ferreteria'],
    );
  });
});
