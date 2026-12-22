// site/src/lib/courseContent.test.mjs
// Render puro de los campos estructurados de cursos.
// Run: node --test site/src/lib/courseContent.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  courseCardMeta,
  coursePlainText,
  groupSyllabus,
  keywordList,
  parseListItems,
  parseProse,
  parseSyllabus,
} from './courseContent.ts';

describe('keywords / tarjeta', () => {
  it('separa, limpia y deduplica palabras clave', () => {
    assert.deepEqual(keywordList('liderazgo, Motivacion, liderazgo,  direccion '), [
      'liderazgo',
      'Motivacion',
      'direccion',
    ]);
  });

  it('la tarjeta usa hasta 3 chips y cuenta viñetas/temas', () => {
    const meta = courseCardMeta({
      keywords: 'a, b, c, d',
      syllabus: 'LIDERAZGO\n– Uno\n– Dos\nTema 1: Intro\nTexto',
      objectives: '– Objetivo uno\n– Objetivo dos',
    });
    assert.deepEqual(meta.chips, ['a', 'b', 'c']);
    assert.equal(meta.itemCount, 5);
  });
});

describe('parseProse', () => {
  it('une líneas de un párrafo y separa por línea en blanco', () => {
    assert.deepEqual(parseProse('Hola\nmundo.\n\nSegundo párrafo.'), [
      { type: 'paragraph', text: 'Hola mundo.' },
      { type: 'paragraph', text: 'Segundo párrafo.' },
    ]);
    assert.deepEqual(parseProse(''), []);
  });
});

describe('parseSyllabus', () => {
  it('detecta etiquetas cortas, temas, viñetas y continuaciones', () => {
    const blocks = parseSyllabus(
      'LIDERAZGO\n– ¿Que es el liderazgo?\n– Atributos: Visión, Acción,\nCapacidad, Comunicación.\n\nTema 1: Intro\nProsa del tema.',
    );
    assert.deepEqual(blocks[0], { type: 'heading', text: 'LIDERAZGO' });
    assert.deepEqual(blocks[1], {
      type: 'list',
      items: ['¿Que es el liderazgo?', 'Atributos: Visión, Acción, Capacidad, Comunicación.'],
    });
    assert.deepEqual(blocks[2], { type: 'heading', text: 'Tema 1: Intro' });
    assert.deepEqual(blocks[3], { type: 'paragraph', text: 'Prosa del tema.' });
  });
});

describe('parseListItems', () => {
  it('agrupa líneas de continuación y separa objetivos nuevos', () => {
    assert.deepEqual(
      parseListItems(
        'Desarrollar habilidades para conducir grupos\nlas metas establecidas.\nAprender a dirigir.\n– Motivar, Delegar\n– Entrenar',
      ),
      [
        'Desarrollar habilidades para conducir grupos las metas establecidas.',
        'Aprender a dirigir.',
        'Motivar, Delegar',
        'Entrenar',
      ],
    );
  });

  it('modalidades: una condición por línea', () => {
    assert.deepEqual(
      parseListItems('A distancia, OnLine.\nSeis meses prorrogables.\nTres oportunidades.'),
      ['A distancia, OnLine.', 'Seis meses prorrogables.', 'Tres oportunidades.'],
    );
  });
});

describe('coursePlainText', () => {
  it('arma la descripción plana desde los campos estructurados', () => {
    assert.equal(
      coursePlainText({
        description: 'Intro.',
        modality: 'Online.',
        syllabus: '– Uno\n– Dos',
        modalities: 'Seis meses.',
      }),
      'Intro. Online. Uno Dos Seis meses.',
    );
  });
});


describe('groupSyllabus', () => {
  it('separa LIDERAZGO y MOTIVACION en bloques independientes', () => {
    const blocks = parseSyllabus(
      'LIDERAZGO\n– Uno\n– Dos\n\nMOTIVACION\n– Tres\n– Cuatro',
    );
    const groups = groupSyllabus(blocks);
    assert.equal(groups.length, 2);
    assert.equal(groups[0].heading, 'LIDERAZGO');
    assert.deepEqual(groups[0].blocks, [{ type: 'list', items: ['Uno', 'Dos'] }]);
    assert.equal(groups[1].heading, 'MOTIVACION');
    assert.deepEqual(groups[1].blocks, [{ type: 'list', items: ['Tres', 'Cuatro'] }]);
  });
});
