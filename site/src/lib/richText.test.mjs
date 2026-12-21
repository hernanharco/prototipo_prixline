// site/src/lib/richText.test.mjs — helpers puros del editor visual del cuerpo
// (YouTube por URL → embed, texto pegado → párrafos HTML).
// Run: node --test site/src/lib/richText.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { plainTextToParagraphHtml, youtubeEmbedHtml, youtubeEmbedUrl } from './richText.ts';

describe('youtubeEmbedUrl', () => {
  it('reconoce watch, youtu.be, shorts, embed e id suelto', () => {
    assert.equal(
      youtubeEmbedUrl('https://www.youtube.com/watch?v=jmRtex1vdzU&t=10s'),
      'https://www.youtube.com/embed/jmRtex1vdzU',
    );
    assert.equal(youtubeEmbedUrl('https://youtu.be/abcDEF12345'), 'https://www.youtube.com/embed/abcDEF12345');
    assert.equal(
      youtubeEmbedUrl('https://www.youtube.com/shorts/xyz98765432'),
      'https://www.youtube.com/embed/xyz98765432',
    );
    assert.equal(
      youtubeEmbedUrl('https://www.youtube.com/embed/existing123'),
      'https://www.youtube.com/embed/existing123',
    );
    assert.equal(youtubeEmbedUrl('jmRtex1vdzU'), 'https://www.youtube.com/embed/jmRtex1vdzU');
  });

  it('rechaza URLs que no son YouTube o tienen id inválido', () => {
    assert.equal(youtubeEmbedUrl('https://example.com/watch?v=jmRtex1vdzU'), null);
    assert.equal(youtubeEmbedUrl('javascript:alert(1)'), null);
    assert.equal(youtubeEmbedUrl('https://youtu.be/corto'), null);
    assert.equal(youtubeEmbedUrl(''), null);
    assert.equal(youtubeEmbedUrl(undefined), null);
  });
});

describe('youtubeEmbedHtml', () => {
  it('genera el figure con iframe permitido por el sanitizador', () => {
    const html = youtubeEmbedHtml('https://www.youtube.com/watch?v=jmRtex1vdzU');
    assert.ok(html?.startsWith('<figure'));
    assert.ok(html.includes('src="https://www.youtube.com/embed/jmRtex1vdzU"'));
    assert.ok(html.includes('loading="lazy"'));
    assert.ok(html.includes('allowfullscreen'));
    assert.ok(html.includes('aspect'));
  });

  it('devuelve null si la URL no es válida', () => {
    assert.equal(youtubeEmbedHtml('https://vimeo.com/123'), null);
  });
});

describe('plainTextToParagraphHtml', () => {
  it('convierte líneas en párrafos <p> escapando HTML', () => {
    assert.equal(
      plainTextToParagraphHtml('Hola mundo\n\nMundo <b> & "comillas"'),
      '<p>Hola mundo</p><p>Mundo &lt;b&gt; &amp; &quot;comillas&quot;</p>',
    );
  });

  it('ignora líneas vacías y devuelve cadena vacía si no hay texto', () => {
    assert.equal(plainTextToParagraphHtml('  \n \n'), '');
    assert.equal(plainTextToParagraphHtml('   '), '');
  });
});
