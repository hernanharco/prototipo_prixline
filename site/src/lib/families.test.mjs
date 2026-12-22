// site/src/lib/families.test.mjs
// Familias editables: helpers de JSON/frontmatter y campo Keystatic.
// Run: node --test site/src/lib/families.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import config from '../../keystatic.config.ts';
import {
  DEFAULT_FAMILIES,
  normalizeFamilies,
  parseFamiliesJson,
  parseFamilyFromMarkdown,
  serializeFamiliesJson,
} from './families.ts';

describe('familias: lista global y parsing', () => {
  it('parte de las 13 familias conocidas con sus labels', () => {
    assert.equal(DEFAULT_FAMILIES.length, 13);
    assert.deepEqual(DEFAULT_FAMILIES[0], {
      value: 'informatica',
      label: 'Informática y tecnología',
    });
  });

  it('normaliza, serializa y parsea el JSON con fallback', () => {
    const two = [
      { value: 'gestion', label: 'Gestión y empresa' },
      { value: 'nueva', label: 'Nueva' },
    ];
    assert.deepEqual(normalizeFamilies({ families: two }), two);
    assert.deepEqual(parseFamiliesJson(serializeFamiliesJson(two)), two);
    assert.deepEqual(parseFamiliesJson('{roto'), DEFAULT_FAMILIES);
  });

  it('lee el campo escalar family del frontmatter', () => {
    assert.deepEqual(parseFamilyFromMarkdown('---\ntitle: Curso\nfamily: gestion\n---\n'), [
      'gestion',
    ]);
    assert.deepEqual(parseFamilyFromMarkdown('---\ntitle: Curso\nfamily: "otros"\n---\n'), [
      'otros',
    ]);
    assert.deepEqual(parseFamilyFromMarkdown('---\ntitle: Curso\n---\n'), []);
  });
});

describe('campo Familia del CMS', () => {
  it('el select estático fue reemplazado por el campo dinámico', () => {
    const field = config.collections.courses.schema.family;
    assert.equal(field.kind, 'form');
    assert.equal(field.parse(undefined), 'otros');
    assert.equal(field.parse('gestion'), 'gestion');
    assert.equal(field.serialize('gestion').value, 'gestion');
    assert.equal(field.serialize(null).value, 'otros');
    assert.doesNotThrow(() => field.validate('gestion'));
    assert.throws(() => field.validate('Con Espacios'));
  });

  it('URL de origen y Extraído el ya no son obligatorios en cursos', () => {
    const schema = config.collections.courses.schema;
    assert.doesNotThrow(() => schema.sourceUrl.validate('', undefined));
    assert.equal(schema.sourceUrl.serialize('').value, '');
    assert.doesNotThrow(() => schema.extractedAt.validate(null, undefined));
    assert.equal(schema.extractedAt.serialize(null).value, undefined);
  });
});
