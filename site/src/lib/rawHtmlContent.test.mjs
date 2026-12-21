// site/src/lib/rawHtmlContent.test.mjs — campo de cuerpo HTML editable
// (fase prixline-cms-post-body): parse/serialize preservan los bytes y el
// editor expone un textarea; reader sigue devolviendo el cuerpo.
// Run: node --test site/src/lib/rawHtmlContent.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rawHtmlContent } from '../../keystatic/helpers.ts';

const enc = new TextEncoder();
const dec = new TextDecoder();
const props = { autoFocus: false, forceValidation: false, onChange: () => {} };

describe('rawHtmlContent — parse/serialize/reader', () => {
  it('parse decodifica el cuerpo del archivo y devuelve "" si no hay contenido', () => {
    const field = rawHtmlContent();
    const html = '<h2>Título</h2>\n<p>Hola &amp; chau</p>\n';
    assert.equal(field.parse(null, { content: enc.encode(html) }), html);
    assert.equal(field.parse(null, { content: undefined }), '');
  });

  it('serialize(string) devuelve los bytes del contenido y no toca el frontmatter', () => {
    const field = rawHtmlContent();
    const html = '<p>cuerpo nuevo</p>\n';
    const out = field.serialize(html);
    assert.equal(out.value, undefined);
    assert.equal(dec.decode(out.content), html);
    assert.equal(out.other.size, 0);
  });

  it('serialize(null) no escribe cuerpo', () => {
    const out = rawHtmlContent().serialize(null);
    assert.equal(out.value, undefined);
    assert.equal(out.content, undefined);
  });

  it('reader.parse sigue devolviendo el cuerpo crudo', () => {
    const field = rawHtmlContent();
    assert.equal(field.reader.parse(null, { content: enc.encode('<p>x</p>') }), '<p>x</p>');
    assert.equal(field.reader.parse(null, { content: undefined }), null);
  });

  it('Input renderiza un textarea controlado con el valor actual', () => {
    const field = rawHtmlContent();
    const element = field.Input({ ...props, value: '<p>hola</p>' });
    assert.equal(element?.type, 'div');
    const children = [element?.props?.children].flat().filter(Boolean);
    const textarea = children.find((child) => child?.type === 'textarea');
    assert.equal(textarea?.props?.value, '<p>hola</p>');
    assert.equal(typeof textarea?.props?.onChange, 'function');
  });
});
