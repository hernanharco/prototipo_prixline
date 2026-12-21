// site/src/lib/links.test.mjs — helper de enlaces para componentes Astro.
// Run: node --test site/src/lib/links.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { homeAnchorHref } from './links.ts';

describe('homeAnchorHref', () => {
  it('prefija con / las anclas puras para que funcionen desde cualquier página', () => {
    assert.equal(homeAnchorHref('#migracion'), '/#migracion');
    assert.equal(homeAnchorHref('#cursos'), '/#cursos');
  });

  it('deja intactas rutas, anclas ya prefijadas y URLs externas', () => {
    assert.equal(homeAnchorHref('/contacto/'), '/contacto/');
    assert.equal(homeAnchorHref('/#comunidad'), '/#comunidad');
    assert.equal(homeAnchorHref('https://example.com/x'), 'https://example.com/x');
  });
});
