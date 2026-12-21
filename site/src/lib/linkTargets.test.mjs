// site/src/lib/linkTargets.test.mjs — destinos del desplegable "Adónde lleva"
// (fase prixline-cms-orden, parte 1): todo href de settings debe ser un destino
// etiquetado, no texto libre con #.
// Run: node --test site/src/lib/linkTargets.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { LINK_TARGETS, isLinkTarget } from '../../keystatic/linkTargets.ts';

const readJson = (relative) =>
  JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8'));

describe('LINK_TARGETS — catálogo de destinos internos', () => {
  it('tiene valores únicos y etiquetas legibles en español', () => {
    const values = LINK_TARGETS.map((target) => target.value);
    assert.equal(new Set(values).size, values.length);
    assert.ok(values.includes('#migracion'));
    assert.ok(values.includes('#cursos'));
    assert.ok(values.includes('/contacto/'));
    assert.ok(LINK_TARGETS.every((target) => target.label.length > 3 && !target.label.startsWith('#')));
  });

  it('incluye la Banda de YouTube de la portada como destino', () => {
    const yt = LINK_TARGETS.find((target) => target.value === '#youtube');
    assert.ok(yt, 'falta #youtube en LINK_TARGETS');
    assert.equal(yt.label, 'Portada → Banda de YouTube');
    assert.equal(isLinkTarget('#youtube'), true);
  });

  it('isLinkTarget valida los valores y rechaza texto libre', () => {
    assert.equal(isLinkTarget('#cursos'), true);
    assert.equal(isLinkTarget('/articulos/'), true);
    assert.equal(isLinkTarget('/#cursos'), false);
    assert.equal(isLinkTarget('javascript:alert(1)'), false);
    assert.equal(isLinkTarget(undefined), false);
  });
});

describe('settings: todos los enlaces usan destinos del desplegable', () => {
  it('nav.json (menú, CTA, pie)', () => {
    const nav = readJson('../../../content/settings/nav.json');
    const hrefs = [
      ...nav.items.map((item) => item.href),
      nav.cta.href,
      nav.footer.blog.href,
    ];
    for (const href of hrefs) {
      assert.equal(isLinkTarget(href), true, `nav href no listado: ${href}`);
    }
  });

  it('home.json (botones de la cabecera de la portada)', () => {
    const home = readJson('../../../content/settings/home.json');
    for (const href of [home.primaryCta.href, home.secondaryCta.href]) {
      assert.equal(isLinkTarget(href), true, `home href no listado: ${href}`);
    }
  });
});
