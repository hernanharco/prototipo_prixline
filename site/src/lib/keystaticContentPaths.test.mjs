// site/src/lib/keystaticContentPaths.test.mjs — fase prixline-cms-server-api
// (S2/S3): directorios permitidos y filtro/orden del árbol para el handler
// server-side. Run: node --test site/src/lib/keystaticContentPaths.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ALLOWED_DIRECTORIES,
  isAllowedFilePath,
  isAllowedTreeAncestor,
  isAllowedTreePath,
  selectTreeEntries,
} from './keystaticContentPaths.ts';

describe('ALLOWED_DIRECTORIES', () => {
  it('lista content/* de Keystatic y el media store de imágenes', () => {
    assert.deepEqual(ALLOWED_DIRECTORIES, [
      'content/posts',
      'content/courses',
      'content/pages',
      'content/settings',
      'site/public/media/uploads',
    ]);
  });
});

describe('isAllowedFilePath — escritura/lectura de un archivo', () => {
  it('acepta archivos dentro de los directorios permitidos', () => {
    assert.equal(isAllowedFilePath('content/posts/foo.md'), true);
    assert.equal(isAllowedFilePath('content/settings/site.json'), true);
    assert.equal(isAllowedFilePath('site/public/media/uploads/x/y.jpg'), true);
  });

  it('rechaza traversal, backslashes, absolutos, vacíos y prefijos trampa', () => {
    for (const bad of [
      undefined,
      null,
      '',
      '.',
      '..',
      '/content/posts/a.md',
      'content/posts/../scripts/a.ts',
      'content/posts/./a.md',
      'content/posts\\a.md',
      'content/posts',
      'content/posts/',
      'content/README.md',
      'content/postsfake/a.md',
      'scripts/a.ts',
      'site/astro.config.mjs',
    ]) {
      assert.equal(isAllowedFilePath(bad), false, `debería rechazar ${JSON.stringify(bad)}`);
    }
  });
});

describe('isAllowedTreePath / isAllowedTreeAncestor — filtro del árbol', () => {
  it('isAllowedTreePath incluye el directorio permitido y sus descendientes', () => {
    assert.equal(isAllowedTreePath('content/posts'), true);
    assert.equal(isAllowedTreePath('content/posts/2020'), true);
    assert.equal(isAllowedTreePath('content/posts/a.md'), true);
    assert.equal(isAllowedTreePath('content/README.md'), false);
    assert.equal(isAllowedTreePath('content'), false);
  });

  it('isAllowedTreeAncestor incluye sólo directorios padre necesarios', () => {
    assert.equal(isAllowedTreeAncestor('content'), true);
    assert.equal(isAllowedTreeAncestor('site'), true);
    assert.equal(isAllowedTreeAncestor('site/public'), true);
    assert.equal(isAllowedTreeAncestor('site/public/media'), true);
    assert.equal(isAllowedTreeAncestor('site/public/media/uploads'), true);
    assert.equal(isAllowedTreeAncestor('odd'), false);
    assert.equal(isAllowedTreeAncestor('content/posts/a.md'), false);
    assert.equal(isAllowedTreeAncestor('.git'), false);
  });
});

describe('selectTreeEntries — entries de GitHub al contrato de Keystatic', () => {
  const gitTree = [
    { path: 'content', mode: '040000', type: 'tree', sha: 't-content' },
    { path: 'content/README.md', mode: '100644', type: 'blob', sha: 'b-readme' },
    { path: 'content/posts', mode: '040000', type: 'tree', sha: 't-posts' },
    { path: 'content/posts/a.md', mode: '100644', type: 'blob', sha: 'b-a' },
    { path: 'site', mode: '040000', type: 'tree', sha: 't-site' },
    { path: 'site/astro.config.mjs', mode: '100644', type: 'blob', sha: 'b-config' },
    { path: 'site/public', mode: '040000', type: 'tree', sha: 't-public' },
    { path: 'site/public/media', mode: '040000', type: 'tree', sha: 't-media' },
    { path: 'site/public/media/uploads', mode: '040000', type: 'tree', sha: 't-uploads' },
    { path: 'site/public/media/uploads/x/y.jpg', mode: '100644', type: 'blob', sha: 'b-img' },
    { path: 'scripts', mode: '040000', type: 'tree', sha: 't-scripts' },
    { path: 'scripts/a.ts', mode: '100644', type: 'blob', sha: 'b-script' },
    { path: 'submodule', mode: '160000', type: 'commit', sha: 'c-sub' },
  ];

  it('filtra a dirs permitidos + ancestros, ordena padre antes que hijo y quita no-blob/tree', () => {
    const entries = selectTreeEntries(gitTree);
    assert.deepEqual(
      entries.map((e) => e.path),
      [
        'content',
        'site',
        'content/posts',
        'site/public',
        'content/posts/a.md',
        'site/public/media',
        'site/public/media/uploads',
        'site/public/media/uploads/x/y.jpg',
      ],
    );
    assert.deepEqual(entries[2], {
      path: 'content/posts',
      mode: '040000',
      type: 'tree',
      sha: 't-posts',
    });
    assert.ok(entries.every((e) => Object.keys(e).sort().join(',') === 'mode,path,sha,type'));
  });

  it('ignora entradas malformadas', () => {
    assert.deepEqual(
      selectTreeEntries([null, {}, { path: 'content/posts/x.md' }, { path: 'content/posts/y.md', mode: '100644', type: 'blob' }]),
      [],
    );
  });
});
