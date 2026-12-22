// site/src/lib/rawHtmlEditor.test.mjs
// Editor visual del cuerpo: etiquetas claras para autores y paleta de iconos.
// Run: node --test site/src/lib/rawHtmlEditor.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { EDITOR_ICON_CHOICES, EDITOR_LABELS } from '../../keystatic/rawHtmlEditor.ts';

describe('editor visual: etiquetas para autores', () => {
  it('no muestra jerga H2/H3 en la barra', () => {
    assert.equal(EDITOR_LABELS.heading, 'Título');
    assert.equal(EDITOR_LABELS.subheading, 'Subtítulo');
    assert.ok(!Object.values(EDITOR_LABELS).some((label) => /^H[23]$/.test(label)));
  });
});

describe('editor visual: iconos', () => {
  it('incluye los iconos frecuentes ✅ y 🎯 sin duplicados', () => {
    assert.ok(EDITOR_ICON_CHOICES.includes('✅'));
    assert.ok(EDITOR_ICON_CHOICES.includes('🎯'));
    assert.equal(new Set(EDITOR_ICON_CHOICES).size, EDITOR_ICON_CHOICES.length);
  });
});
