// site/src/lib/postsNewEntry.test.mjs — un artículo nuevo creado desde el CMS
// no debe exigir metadatos de WordPress (id/sourceUrl/originUrl opcionales).
// Run: node --test site/src/lib/postsNewEntry.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import config from '../../keystatic.config.ts';

const schema = config.collections.posts.schema;

const acceptsEmpty = (field) => {
  const parsed = field.parse(undefined, undefined);
  assert.doesNotThrow(() => field.validate(parsed, undefined));
};

describe('posts: metadatos de WordPress opcionales para artículos nuevos', () => {
  it('id no es obligatorio', () => {
    acceptsEmpty(schema.id);
  });

  it('sourceUrl y originUrl no son obligatorios', () => {
    acceptsEmpty(schema.sourceUrl);
    acceptsEmpty(schema.originUrl);
  });

  it('slug sigue siendo obligatorio (lo exige el nombre de archivo)', () => {
    const parsed = schema.slug.parse(undefined, undefined);
    assert.throws(() => schema.slug.validate(parsed, undefined));
  });
});
