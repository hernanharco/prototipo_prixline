// site/src/lib/cmsCourseToolbar.test.mjs
// Barra contextual de escritura para los campos de texto de Cursos.
// Run: node --test site/src/lib/cmsCourseToolbar.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  COURSE_TOOLBAR_CSS,
  COURSE_TOOLBAR_SCRIPT,
  COURSE_TOOLBAR_SCRIPT_ID,
  COURSE_TOOLBAR_STYLE_ID,
  injectCourseToolbarHtml,
} from './cmsCourseToolbar.ts';

const PAGE = '<!doctype html><html><head><title>x</title></head><body></body></html>';

describe('injectCourseToolbarHtml', () => {
  it('inyecta estilo y script una sola vez dentro de <head>', () => {
    const once = injectCourseToolbarHtml(PAGE);
    assert.ok(once.includes(`id="${COURSE_TOOLBAR_STYLE_ID}"`));
    assert.ok(once.includes(`id="${COURSE_TOOLBAR_SCRIPT_ID}"`));
    assert.ok(once.indexOf(COURSE_TOOLBAR_SCRIPT_ID) < once.indexOf('</head>'));
    assert.equal(injectCourseToolbarHtml(once), once);
  });

  it('sin </head> lo prepende sin romper el HTML', () => {
    const out = injectCourseToolbarHtml('<div id="root"></div>');
    assert.ok(out.startsWith('<style'));
    assert.ok(out.endsWith('<div id="root"></div>'));
  });
});

describe('COURSE_TOOLBAR_SCRIPT / CSS', () => {
  it('es una sola barra contextual que actúa sobre el textarea activo', () => {
    assert.ok(!COURSE_TOOLBAR_SCRIPT.includes('</script'));
    assert.ok(COURSE_TOOLBAR_SCRIPT.includes('prx-course-toolbar'));
    assert.ok(COURSE_TOOLBAR_SCRIPT.includes('/collection/courses/'));
    assert.ok(COURSE_TOOLBAR_SCRIPT.includes('aria-labelledby'));
    assert.ok(COURSE_TOOLBAR_SCRIPT.includes('TEXTAREA'));
    assert.ok(COURSE_TOOLBAR_SCRIPT.includes('HTMLTextAreaElement'));
    assert.ok(COURSE_TOOLBAR_SCRIPT.includes('prx-course-toolbar__icons'));
    assert.ok(COURSE_TOOLBAR_SCRIPT.includes('✅'));
    assert.ok(COURSE_TOOLBAR_SCRIPT.includes('🎯'));
  });

  it('cubre los campos de Cursos y sus acciones de texto', () => {
    for (const text of ['Temarios', 'Objetivos', 'Modalidades', 'Presentación', 'Destinatarios']) {
      assert.ok(COURSE_TOOLBAR_SCRIPT.includes(text), `falta el campo ${text}`);
    }
    for (const action of ['paragraph', 'bullet', 'tema', 'modulo', 'unidad']) {
      assert.ok(COURSE_TOOLBAR_SCRIPT.includes(`key: '${action}'`), `falta la acción ${action}`);
    }
    assert.ok(COURSE_TOOLBAR_CSS.includes('.prx-course-toolbar'));
    assert.ok(COURSE_TOOLBAR_SCRIPT.includes('Icono'));
    assert.ok(COURSE_TOOLBAR_CSS.includes('.prx-course-toolbar__icons'));
    assert.ok(COURSE_TOOLBAR_CSS.includes('position: fixed'));
  });
});
