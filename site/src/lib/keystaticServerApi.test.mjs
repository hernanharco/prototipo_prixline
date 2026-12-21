// site/src/lib/keystaticServerApi.test.mjs — fase prixline-cms-server-api
// (S2): contrato HTTP del handler que reemplaza la API local de Keystatic.
// Run: node --test site/src/lib/keystaticServerApi.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { handleKeystaticRequest, parseRestParams } from './keystaticServerApi.ts';

const SHA = 'a'.repeat(40);
const TREE = [
  { path: 'content', mode: '040000', type: 'tree', sha: 't-content' },
  { path: 'content/posts', mode: '040000', type: 'tree', sha: 't-posts' },
  { path: 'content/posts/a.md', mode: '100644', type: 'blob', sha: 'blob-a' },
];

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const OPTS = { repo: 'owner/repo', branch: 'main', token: 'tok', fetchFn: null };

function ghFetch({ updateStatus = 200 } = {}) {
  return async (url, init = {}) => {
    const method = init.method ?? 'GET';
    const u = String(url);
    if (method === 'GET' && u.endsWith('/git/trees/main?recursive=1')) return json({ tree: TREE });
    if (method === 'GET' && u.endsWith(`/git/blobs/${SHA}`)) {
      return json({ content: Buffer.from('hola').toString('base64'), encoding: 'base64' });
    }
    if (method === 'GET' && u.endsWith('/git/blobs/' + 'f'.repeat(40))) return json({ message: 'Not Found' }, 404);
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

const req = (method, headers = {}, body) => new Request('http://localhost/api/keystatic/x', { method, headers, body });
const optsWith = (fetchFn, overrides = {}) => ({ ...OPTS, fetchFn, ...overrides });

describe('parseRestParams', () => {
  it('separa segmentos y decodifica URL-encoding tolerando fallos', () => {
    assert.deepEqual(parseRestParams('tree'), ['tree']);
    assert.deepEqual(parseRestParams('blob/abc/content/posts/caf%C3%A9.md'), [
      'blob',
      'abc',
      'content',
      'posts',
      'café.md',
    ]);
    assert.deepEqual(parseRestParams('bad/%E0%A4%A'), ['bad', '%E0%A4%A']);
    assert.deepEqual(parseRestParams(undefined), []);
  });
});

describe('sin token de servicio', () => {
  it('responde 503 con mensaje explícito en cualquier ruta', async () => {
    const res = await handleKeystaticRequest(
      req('GET', { 'no-cors': '1' }),
      ['tree'],
      optsWith(ghFetch(), { token: undefined }),
    );
    assert.equal(res.status, 503);
    assert.match(await res.text(), /KEYSTATIC_GITHUB_SERVICE_TOKEN/);
  });
});

describe('GET tree', () => {
  it('exige no-cors: 1', async () => {
    const res = await handleKeystaticRequest(req('GET'), ['tree'], optsWith(ghFetch()));
    assert.equal(res.status, 400);
    assert.equal(await res.text(), 'Bad Request');
  });

  it('devuelve 200 JSON con las entries filtradas', async () => {
    const res = await handleKeystaticRequest(req('GET', { 'no-cors': '1' }), ['tree'], optsWith(ghFetch()));
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /application\/json/);
    assert.deepEqual(await res.json(), TREE);
  });
});

describe('GET blob', () => {
  it('devuelve los bytes del blob', async () => {
    const res = await handleKeystaticRequest(
      req('GET', { 'no-cors': '1' }),
      ['blob', SHA, 'content', 'posts', 'a.md'],
      optsWith(ghFetch()),
    );
    assert.equal(res.status, 200);
    assert.equal(await res.text(), 'hola');
  });

  it('rechaza header ausente, path no permitido o sha inválido con 400', async () => {
    const cases = [
      [req('GET'), ['blob', SHA, 'content', 'posts', 'a.md']],
      [req('GET', { 'no-cors': '1' }), ['blob', SHA, 'scripts', 'a.ts']],
      [req('GET', { 'no-cors': '1' }), ['blob', SHA, 'content', 'posts', '..', 'x']],
      [req('GET', { 'no-cors': '1' }), ['blob', 'not-a-sha', 'content', 'posts', 'a.md']],
    ];
    for (const [r, params] of cases) {
      const res = await handleKeystaticRequest(r, params, optsWith(ghFetch()));
      assert.equal(res.status, 400, `params=${JSON.stringify(params)}`);
      assert.equal(await res.text(), 'Bad Request');
    }
  });

  it('devuelve 404 si el blob no existe', async () => {
    const res = await handleKeystaticRequest(
      req('GET', { 'no-cors': '1' }),
      ['blob', 'f'.repeat(40), 'content', 'posts', 'a.md'],
      optsWith(ghFetch()),
    );
    assert.equal(res.status, 404);
    assert.equal(await res.text(), 'Not Found');
  });
});

describe('POST update', () => {
  const headers = { 'no-cors': '1', 'content-type': 'application/json' };
  const body = JSON.stringify({
    additions: [{ path: 'content/posts/a.md', contents: Buffer.from('hola').toString('base64') }],
    deletions: [],
  });

  it('exige no-cors: 1 y content-type application/json exactos', async () => {
    for (const h of [
      { 'content-type': 'application/json' },
      { 'no-cors': '1', 'content-type': 'text/plain' },
    ]) {
      const res = await handleKeystaticRequest(req('POST', h, body), ['update'], optsWith(ghFetch()));
      assert.equal(res.status, 400);
      assert.equal(await res.text(), 'Bad Request');
    }
  });

  it('rechaza JSON, base64 o paths inválidos con 400 Bad data', async () => {
    const bad = [
      'no-es-json',
      JSON.stringify({ additions: 'x', deletions: [] }),
      JSON.stringify({ additions: [{ path: 'scripts/a.ts', contents: 'aG9sYQ==' }], deletions: [] }),
      JSON.stringify({ additions: [{ path: 'content/posts/a.md', contents: '***' }], deletions: [] }),
      JSON.stringify({ additions: [], deletions: [{ path: 'content/posts/../../x' }] }),
    ];
    for (const b of bad) {
      const res = await handleKeystaticRequest(req('POST', headers, b), ['update'], optsWith(ghFetch()));
      assert.equal(res.status, 400, `body=${b}`);
      assert.equal(await res.text(), 'Bad data');
    }
  });

  it('guarda en GitHub y devuelve 200 con las entries actualizadas', async () => {
    const res = await handleKeystaticRequest(req('POST', headers, body), ['update'], optsWith(ghFetch()));
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), TREE);
  });

  it('conflicto persistente de rama (422 en PATCH) → 409', async () => {
    const res = await handleKeystaticRequest(
      req('POST', headers, body),
      ['update'],
      optsWith(ghFetch({ updateStatus: 422 })),
    );
    assert.equal(res.status, 409);
    assert.match(await res.text(), /reload|recarg/i);
  });

  it('error de GitHub → 502', async () => {
    const failing = async () => json({ message: 'boom' }, 500);
    const res = await handleKeystaticRequest(req('POST', headers, body), ['update'], optsWith(failing));
    assert.equal(res.status, 502);
  });
});

describe('rutas no contempladas', () => {
  it('devuelve 404 Not Found', async () => {
    const res = await handleKeystaticRequest(req('GET', { 'no-cors': '1' }), ['github', 'login'], optsWith(ghFetch()));
    assert.equal(res.status, 404);
    assert.equal(await res.text(), 'Not Found');
  });
});

describe('GET summary — datos vivos del Panel', () => {
  it('cuenta posts/courses/pages/settings/media y devuelve el último commit', async () => {
    const fetchFn = async (url, init = {}) => {
      const u = String(url);
      const method = init.method ?? 'GET';
      if (method === 'GET' && u.endsWith('/git/trees/main?recursive=1')) {
        return json({
          tree: [
            { path: 'content', mode: '040000', type: 'tree', sha: 't0' },
            { path: 'content/posts', mode: '040000', type: 'tree', sha: 't1' },
            { path: 'content/posts/a.md', mode: '100644', type: 'blob', sha: 'b1' },
            { path: 'content/posts/b.md', mode: '100644', type: 'blob', sha: 'b2' },
            { path: 'content/courses', mode: '040000', type: 'tree', sha: 't2' },
            { path: 'content/courses/c.md', mode: '100644', type: 'blob', sha: 'b3' },
            { path: 'content/pages', mode: '040000', type: 'tree', sha: 't3' },
            { path: 'content/pages/contacto.md', mode: '100644', type: 'blob', sha: 'b4' },
            { path: 'content/settings', mode: '040000', type: 'tree', sha: 't4' },
            { path: 'content/settings/site.json', mode: '100644', type: 'blob', sha: 'b5' },
            { path: 'site', mode: '040000', type: 'tree', sha: 't5' },
            { path: 'site/public', mode: '040000', type: 'tree', sha: 't6' },
            { path: 'site/public/media', mode: '040000', type: 'tree', sha: 't7' },
            { path: 'site/public/media/uploads', mode: '040000', type: 'tree', sha: 't8' },
            { path: 'site/public/media/uploads/x.jpg', mode: '100644', type: 'blob', sha: 'b6' },
          ],
        });
      }
      if (method === 'GET' && u.endsWith('/commits?sha=main&per_page=1')) {
        return json([
          { sha: 'abc1234def', commit: { message: 'content: update via /admin', author: { date: '2026-12-21T10:00:00Z' } } },
        ]);
      }
      throw new Error(`unexpected ${method} ${u}`);
    };
    const res = await handleKeystaticRequest(req('GET'), ['summary'], optsWith(fetchFn));
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /application\/json/);
    assert.deepEqual(await res.json(), {
      repo: 'owner/repo',
      branch: 'main',
      counts: { posts: 2, courses: 1, pages: 1, settings: 1, media: 1 },
      lastCommit: {
        sha: 'abc1234def',
        message: 'content: update via /admin',
        date: '2026-12-21T10:00:00Z',
      },
    });
  });

  it('sin token de servicio responde 503 (el panel lo muestra como aviso)', async () => {
    const res = await handleKeystaticRequest(req('GET'), ['summary'], optsWith(ghFetch(), { token: undefined }));
    assert.equal(res.status, 503);
  });
});
