// scripts/course-sections.test.ts — parser de cuerpos importados de cursos a
// campos estructurados del CMS.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { isKeywordLine, splitCourseBody } from './course-sections.ts';

const SAMPLE = `

# CURSO DE LIDERAZGO Y MOTIVACION

liderazgo, motivacion, coordinacion, direccion

Para poder obtener el máximo potencial de un grupo
de trabajo.

“Un curso creado para liderar y motivar al personal”

TEMARIOS:

LIDERAZGO
– ¿Que es el liderazgo?
– El líder y su contexto.

DESTINATARIOS:

Este curso esta dirigido a:
Jefes de equipos y profesionales.

OBJETIVOS:

Desarrollar habilidades para conducir grupos.
Aprender a dirigir y motivar.

Modalidades: A distancia, OnLine.
Seis meses prorrogables de tiempo para cursarlo.
`;

describe('splitCourseBody', () => {
  it('reconoce palabras clave, presentación y secciones etiquetadas', () => {
    assert.ok(isKeywordLine('liderazgo, motivacion, coordinacion, direccion'));
    assert.equal(isKeywordLine('Una frase con punto.'), false);
    const sections = splitCourseBody(SAMPLE);
    assert.equal(sections.keywords, 'liderazgo, motivacion, coordinacion, direccion');
    assert.match(sections.description, /máximo potencial/);
    assert.match(sections.description, /Un curso creado para liderar/);
    assert.match(sections.syllabus, /LIDERAZGO/);
    assert.match(sections.syllabus, /– ¿Que es el liderazgo\?/);
    assert.match(sections.audience, /Jefes de equipos/);
    assert.match(sections.objectives, /Desarrollar habilidades/);
    assert.equal(sections.modality, 'A distancia, OnLine.');
    assert.match(sections.modalities, /^Seis meses prorrogables/);
    assert.doesNotMatch(sections.syllabus, /Modalidades/);
    assert.doesNotMatch(sections.modalities, /^A distancia/);
  });

  it('sin etiquetas: la primera viñeta o Tema inicia Temarios', () => {
    const sections = splitCourseBody(
      '# CURSO X\n\nclave uno, clave dos\n\nPresentación breve.\n\n– Primer punto\n– Segundo punto\n\nModalidades: Online.\n',
    );
    assert.equal(sections.keywords, 'clave uno, clave dos');
    assert.equal(sections.description, 'Presentación breve.');
    assert.match(sections.syllabus, /– Primer punto/);
    assert.equal(sections.modality, 'Online.');
    assert.equal(sections.modalities, '');
    assert.equal(sections.audience, '');
    assert.equal(sections.objectives, '');
  });

  it('separa Modalidades pegada al final de una viñeta', () => {
    const sections = splitCourseBody(
      '# CURSO X\n\n– Último temaModalidades: A distancia.\nSeis meses.\n',
    );
    assert.match(sections.syllabus, /Último tema$/);
    assert.equal(sections.modality, 'A distancia.');
    assert.equal(sections.modalities, 'Seis meses.');
  });

  it('conserva todas las líneas no marcadoras en algún campo', () => {
    const sections = splitCourseBody(SAMPLE);
    const all = [
      sections.keywords,
      sections.description,
      sections.syllabus,
      sections.audience,
      sections.objectives,
      sections.modality,
      sections.modalities,
    ].join('\n');
    for (const line of [
      'Para poder obtener el máximo potencial de un grupo',
      'LIDERAZGO',
      '– El líder y su contexto.',
      'Jefes de equipos y profesionales.',
      'Aprender a dirigir y motivar.',
      'Seis meses prorrogables de tiempo para cursarlo.',
    ]) {
      assert.ok(all.includes(line), `se perdió la línea: ${line}`);
    }
  });
});
