// site/src/lib/keystaticCategoriesServer.test.mjs
// API /api/keystatic/categories: lista global + uso por entrada (tarball),
// alta/baja y bloqueo al quitar categorías en uso.
// Run: node --test site/src/lib/keystaticCategoriesServer.test.mjs
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { describe, it } from 'node:test';

import { handleKeystaticRequest } from './keystaticServerApi.ts';
import { extractContentMarkdownFromTar } from './keystaticTaxonomyServer.ts';
import { serializeCategoriesJson } from './categories.ts';
import { DEFAULT_FAMILIES, serializeFamiliesJson } from './families.ts';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function makeTar(entries) {
  const chunks = [];
  for (const [name, content] of entries) {
    const data = Buffer.from(content, 'utf8');
    const header = Buffer.alloc(512, 0);
    header.write(name, 0, 100, 'utf8');
    header.write('0000644', 100, 7, 'ascii');
    header.write('0000000', 108, 7, 'ascii');
    header.write('0000000', 116, 7, 'ascii');
    header.write(data.length.toString(8).padStart(11, '0'), 124, 11, 'ascii');
    header.write('00000000000', 136, 11, 'ascii');
    header.write('        ', 148, 8, 'ascii');
    header.write('0', 156, 1, 'ascii');
    header.write('ustar\0', 257, 6, 'ascii');
    header.write('00', 263, 2, 'ascii');
    chunks.push(header, data, Buffer.alloc((512 - (data.length % 512)) % 512, 0));
  }
  chunks.push(Buffer.alloc(1024, 0));
  return Buffer.concat(chunks);
}

const CATS = [
  { value: 'empleo', label: 'Empleo' },
  { value: 'cursos', label: 'Cursos' },
  { value: 'formacion', label: 'Formación' },
  { value: 'opiniones', label: 'Opiniones' },
];

const TREE = [
  { path: 'content', mode: '040000', type: 'tree', sha: 't-content' },
  { path: 'content/settings', mode: '040000', type: 'tree', sha: 't-settings' },
  { path: 'content/settings/categories.json', mode: '100644', type: 'blob', sha: 'catsha' },
  { path: 'content/settings/families.json', mode: '100644', type: 'blob', sha: 'famsha' },
];

const FAMS = DEFAULT_FAMILIES;

const MARKDOWN = [
  ['repo-main/content/posts/a.md', '---\ntitle: A\ncategories:\n  - empleo\n  - cursos\n---\n<p>A</p>\n'],
  ['repo-main/content/posts/b.md', '---\ntitle: B\ncategories:\n  - empleo\n---\n<p>B</p>\n'],
  ['repo-main/content/courses/c.md', '---\ntitle: C\ncategories:\n  - formacion\nfamily: gestion\n---\n'],
  ['repo-main/content/pages/p.md', '---\ntitle: P\ncategories: [empleo, "opiniones"]\n---\n'],
  ['repo-main/other/ignored.md', '---\ncategories:\n  - empleo\n---\n'],
];
const TAR_GZ = gzipSync(makeTar(MARKDOWN));

function ghFetch({ tarballOk = true, updateStatus = 200, calls = [], categories = CATS } = {}) {
  return async (url, init = {}) => {
    const method = init.method ?? 'GET';
    const u = String(url);
    calls.push(`${method} ${u}`);
    if (method === 'GET' && u.endsWith('/git/trees/main?recursive=1')) return json({ tree: TREE });
    if (method === 'GET' && u.endsWith('/git/blobs/catsha')) {
      return json({ content: Buffer.from(serializeCategoriesJson(categories)).toString('base64'), encoding: 'base64' });
    }
    if (method === 'GET' && u.endsWith('/git/blobs/famsha')) {
      return json({ content: Buffer.from(serializeFamiliesJson(FAMS)).toString('base64'), encoding: 'base64' });
    }
    if (method === 'GET' && u.endsWith('/repos/owner/repo/tarball/main')) {
      if (!tarballOk) return json({ message: 'boom' }, 500);
      return new Response(TAR_GZ, { status: 200 });
    }
    if (method === 'GET' && u.endsWith('/git/ref/heads/main')) return json({ object: { sha: 'head1' } });
    if (method === 'GET' && u.endsWith('/git/commits/head1')) return json({ tree: { sha: 'base-tree' } });
    if (method === 'POST' && u.endsWith('/git/blobs')) return json({ sha: 'new-blob' });
    if (method === 'POST' && u.endsWith('/git/trees')) return json({ sha: 'new-tree' });
    if (method === 'POST' && u.endsWith('/git/commits')) return json({ sha: 'new-commit' });
    if (method === 'PATCH' && u.endsWith('/git/refs/heads/main')) {
      return updateStatus === 200 ? json({}, 200) : json({ message: 'Update is not a fast forward' }, updateStatus);
    }
    if (method === 'GET' && u.endsWith('/git/trees/new-tree?recursive=1')) return json({ tree: TREE });
    throw new Error(`unexpected ${method} ${u}`);
  };
}

const OPTS = (fetchFn) => ({ repo: 'owner/repo', branch: 'main', token: 'tok', fetchFn });
const getReq = () => new Request('http://localhost/api/keystatic/categories', { headers: { 'no-cors': '1' } });
const postReq = (body, headers = { 'no-cors': '1', 'content-type': 'application/json' }) =>
  new Request('http://localhost/api/keystatic/categories', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

describe('extractContentMarkdownFromTar', () => {
  it('extrae solo los .md de posts/courses/pages y tolera ustar prefix', () => {
    const files = extractContentMarkdownFromTar(makeTar(MARKDOWN));
    assert.equal(files.length, 4);
    assert.ok(files.every((text) => !text.includes('ignored')));
  });
});

describe('GET /api/keystatic/categories', () => {
  it('devuelve la lista global y el uso contado en todas las secciones', async () => {
    const res = await handleKeystaticRequest(getReq(), ['categories'], OPTS(ghFetch()));
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.deepEqual(data.categories, CATS);
    assert.deepEqual(data.usage, { empleo: 3, cursos: 1, formacion: 1, opiniones: 1 });
  });

  it('exige no-cors: 1', async () => {
    const res = await handleKeystaticRequest(
      new Request('http://localhost/api/keystatic/categories'),
      ['categories'],
      OPTS(ghFetch()),
    );
    assert.equal(res.status, 400);
  });

  it('devuelve 502 si falla el tarball', async () => {
    const res = await handleKeystaticRequest(getReq(), ['categories'], OPTS(ghFetch({ tarballOk: false })));
    assert.equal(res.status, 502);
  });
});

describe('POST /api/keystatic/categories', () => {
  it('agrega una categoría nueva y commitea el JSON', async () => {
    const calls = [];
    const next = [...CATS, { value: 'ofertas', label: 'Ofertas' }];
    const res = await handleKeystaticRequest(
      postReq({ categories: next }),
      ['categories'],
      OPTS(ghFetch({ calls })),
    );
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).categories, next);
    assert.ok(calls.some((line) => line === 'POST https://api.github.com/repos/owner/repo/git/blobs'));
    assert.ok(!calls.some((line) => line.includes('/tarball/')));
  });

  it('bloquea con 409 quitar una categoría en uso y no commitea', async () => {
    const calls = [];
    const next = CATS.filter((c) => c.value !== 'empleo');
    const res = await handleKeystaticRequest(
      postReq({ categories: next }),
      ['categories'],
      OPTS(ghFetch({ calls })),
    );
    assert.equal(res.status, 409);
    const data = await res.json();
    assert.equal(data.error, 'item-in-use');
    assert.deepEqual(data.inUse, [{ value: 'empleo', label: 'Empleo', count: 3 }]);
    assert.ok(!calls.some((line) => line.startsWith('POST ') && line.endsWith('/git/blobs')));
  });

  it('permite quitar una categoría sin uso y rechaza payloads inválidos', async () => {
    const calls = [];
    const withUnused = [...CATS, { value: 'temporal', label: 'Temporal' }];
    const res = await handleKeystaticRequest(
      postReq({ categories: CATS }),
      ['categories'],
      OPTS(ghFetch({ categories: withUnused, calls })),
    );
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).categories, CATS);
    assert.ok(calls.some((line) => line === 'POST https://api.github.com/repos/owner/repo/git/blobs'));
    const bad = await handleKeystaticRequest(
      postReq({ categories: [{ value: 'mal valor', label: 'x' }] }),
      ['categories'],
      OPTS(ghFetch()),
    );
    assert.equal(bad.status, 400);
  });
});

describe('GET/POST /api/keystatic/families', () => {
  it('devuelve la lista de familias y el uso por cursos (campo family)', async () => {
    const res = await handleKeystaticRequest(getReq(), ['families'], OPTS(ghFetch()));
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.deepEqual(data.families, FAMS);
    assert.deepEqual(data.usage, { gestion: 1 });
  });

  it('bloquea quitar una familia en uso y permite agregar una nueva', async () => {
    const calls = [];
    const removeInUse = FAMS.filter((family) => family.value !== 'gestion');
    const blocked = await handleKeystaticRequest(
      postReq({ families: removeInUse }),
      ['families'],
      OPTS(ghFetch({ calls })),
    );
    assert.equal(blocked.status, 409);
    const blockedData = await blocked.json();
    assert.equal(blockedData.error, 'item-in-use');
    assert.deepEqual(blockedData.inUse, [
      { value: 'gestion', label: 'Gestión y empresa', count: 1 },
    ]);
    assert.ok(!calls.some((line) => line.startsWith('POST ') && line.endsWith('/git/blobs')));
    const added = [...FAMS, { value: 'nueva-familia', label: 'Nueva familia' }];
    const ok = await handleKeystaticRequest(
      postReq({ families: added }),
      ['families'],
      OPTS(ghFetch()),
    );
    assert.equal(ok.status, 200);
    assert.deepEqual((await ok.json()).families, added);
  });
});
