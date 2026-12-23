// site/src/lib/keystaticGithubStore.test.mjs — fase prixline-cms-server-api
// (S2): cliente GitHub server-side con fetch inyectado (sin red real).
// Run: node --test site/src/lib/keystaticGithubStore.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  GitHubApiError,
  commitChanges,
  fetchBlob,
  fetchLatestCommit,
  fetchTreeEntries,
} from './keystaticGithubStore.ts';

const OPTS = { repo: 'owner/repo', branch: 'main', token: 'tok-123' };

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const treeFixture = [
  { path: 'content', mode: '040000', type: 'tree', sha: 't-content' },
  { path: 'content/posts', mode: '040000', type: 'tree', sha: 't-posts' },
  { path: 'content/posts/a.md', mode: '100644', type: 'blob', sha: 'blob-a' },
  { path: 'scripts', mode: '040000', type: 'tree', sha: 't-scripts' },
];

function recordingFetch(handler) {
  const calls = [];
  const fetchFn = async (url, init = {}) => {
    const call = { url: String(url), method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) : undefined, headers: init.headers };
    calls.push(call);
    return handler(call, calls.length);
  };
  return { fetchFn, calls };
}

describe('fetchTreeEntries', () => {
  it('llama a git/trees/<branch>?recursive=1 con Bearer y devuelve entries filtrados', async () => {
    const { fetchFn, calls } = recordingFetch(() => json({ tree: treeFixture }));
    const entries = await fetchTreeEntries({ ...OPTS, fetchFn });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.github.com/repos/owner/repo/git/trees/main?recursive=1');
    assert.equal(calls[0].headers.Authorization, 'Bearer tok-123');
    assert.deepEqual(entries.map((e) => e.path), ['content', 'content/posts', 'content/posts/a.md']);
  });

  it('convierte error de GitHub en GitHubApiError con status', async () => {
    const { fetchFn } = recordingFetch(() => json({ message: 'Bad credentials' }, 401));
    await assert.rejects(
      () => fetchTreeEntries({ ...OPTS, fetchFn }),
      (err) => err instanceof GitHubApiError && err.status === 401 && /Bad credentials/.test(err.message),
    );
  });
});

describe('fetchBlob', () => {
  it('decodifica el contenido base64 de git/blobs/<sha>', async () => {
    const { fetchFn, calls } = recordingFetch(() =>
      json({ content: Buffer.from('hola mundo').toString('base64') + '\n', encoding: 'base64' }),
    );
    const bytes = await fetchBlob({ ...OPTS, fetchFn }, 'a'.repeat(40));
    assert.equal(calls[0].url, `https://api.github.com/repos/owner/repo/git/blobs/${'a'.repeat(40)}`);
    assert.equal(Buffer.from(bytes).toString('utf8'), 'hola mundo');
  });

  it('devuelve null cuando GitHub responde 404', async () => {
    const { fetchFn } = recordingFetch(() => json({ message: 'Not Found' }, 404));
    assert.equal(await fetchBlob({ ...OPTS, fetchFn }, 'b'.repeat(40)), null);
  });
});

describe('commitChanges', () => {
  it('crea blobs, árbol con base_tree, commit y mueve la ref; devuelve entries', async () => {
    const { fetchFn, calls } = recordingFetch(({ url, method }) => {
      if (method === 'GET' && url.endsWith('/git/ref/heads/main')) return json({ object: { sha: 'head1' } });
      if (method === 'GET' && url.endsWith('/git/commits/head1')) return json({ tree: { sha: 'base-tree' } });
      if (method === 'POST' && url.endsWith('/git/blobs')) return json({ sha: 'new-blob' });
      if (method === 'POST' && url.endsWith('/git/trees')) return json({ sha: 'new-tree' });
      if (method === 'POST' && url.endsWith('/git/commits')) return json({ sha: 'new-commit' });
      if (method === 'PATCH' && url.endsWith('/git/refs/heads/main')) return json({}, 200);
      if (method === 'GET' && url.endsWith('/git/trees/new-tree?recursive=1')) return json({ tree: treeFixture });
      throw new Error(`unexpected ${method} ${url}`);
    });

    const entries = await commitChanges(
      { ...OPTS, fetchFn },
      {
        additions: [{ path: 'content/posts/a.md', bytes: new TextEncoder().encode('hola') }],
        deletions: [{ path: 'content/posts/b.md' }],
      },
    );

    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url.replace('https://api.github.com/repos/owner/repo', '')}`),
      [
        'GET /git/ref/heads/main',
        'GET /git/commits/head1',
        'POST /git/blobs',
        'POST /git/trees',
        'POST /git/commits',
        'PATCH /git/refs/heads/main',
        'GET /git/trees/new-tree?recursive=1',
      ],
    );
    assert.equal(calls[2].body.encoding, 'base64');
    assert.equal(Buffer.from(calls[2].body.content, 'base64').toString('utf8'), 'hola');
    assert.equal(calls[3].body.base_tree, 'base-tree');
    assert.deepEqual(calls[3].body.tree, [
      { path: 'content/posts/a.md', mode: '100644', type: 'blob', sha: 'new-blob' },
      { path: 'content/posts/b.md', mode: '100644', type: 'blob', sha: null },
    ]);
    assert.equal(calls[4].body.tree, 'new-tree');
    assert.deepEqual(calls[4].body.parents, ['head1']);
    assert.match(calls[4].body.message, /content/);
    assert.deepEqual(calls[5].body, { sha: 'new-commit', force: false });
    assert.deepEqual(entries.map((e) => e.path), ['content', 'content/posts', 'content/posts/a.md']);
  });

  it('usa el mensaje propio del commit cuando changes.message está presente', async () => {
    const { fetchFn, calls } = recordingFetch(({ url, method }) => {
      if (method === 'GET' && url.endsWith('/git/ref/heads/main')) return json({ object: { sha: 'head1' } });
      if (method === 'GET' && url.endsWith('/git/commits/head1')) return json({ tree: { sha: 'base-tree' } });
      if (method === 'POST' && url.endsWith('/git/blobs')) return json({ sha: 'new-blob' });
      if (method === 'POST' && url.endsWith('/git/trees')) return json({ sha: 'new-tree' });
      if (method === 'POST' && url.endsWith('/git/commits')) return json({ sha: 'new-commit' });
      if (method === 'PATCH' && url.endsWith('/git/refs/heads/main')) return json({}, 200);
      if (method === 'GET' && url.endsWith('/git/trees/new-tree?recursive=1')) return json({ tree: treeFixture });
      throw new Error(`unexpected ${method} ${url}`);
    });

    await commitChanges(
      { ...OPTS, fetchFn },
      {
        additions: [{ path: 'content/settings/videos.json', bytes: new Uint8Array([123, 125]) }],
        deletions: [],
        message: 'content: sync YouTube videos (6)',
      },
    );
    const commitCalls = calls.filter((c) => c.method === 'POST' && c.url.endsWith('/git/commits'));
    assert.equal(commitCalls.length, 1);
    assert.equal(commitCalls[0].body.message, 'content: sync YouTube videos (6)');
  });

  it('mantiene el mensaje por defecto cuando changes.message no se provee', async () => {
    const { fetchFn, calls } = recordingFetch(({ url, method }) => {
      if (method === 'GET' && url.endsWith('/git/ref/heads/main')) return json({ object: { sha: 'head1' } });
      if (method === 'GET' && url.endsWith('/git/commits/head1')) return json({ tree: { sha: 'base-tree' } });
      if (method === 'POST' && url.endsWith('/git/blobs')) return json({ sha: 'new-blob' });
      if (method === 'POST' && url.endsWith('/git/trees')) return json({ sha: 'new-tree' });
      if (method === 'POST' && url.endsWith('/git/commits')) return json({ sha: 'new-commit' });
      if (method === 'PATCH' && url.endsWith('/git/refs/heads/main')) return json({}, 200);
      if (method === 'GET' && url.endsWith('/git/trees/new-tree?recursive=1')) return json({ tree: treeFixture });
      throw new Error(`unexpected ${method} ${url}`);
    });

    await commitChanges(
      { ...OPTS, fetchFn },
      { additions: [{ path: 'content/posts/a.md', bytes: new Uint8Array([1]) }], deletions: [] },
    );
    const commitCalls = calls.filter((c) => c.method === 'POST' && c.url.endsWith('/git/commits'));
    assert.equal(commitCalls[0].body.message, 'content: update via /admin (1 added, 0 deleted)');
  });

  it('reintenta una vez si la rama se movió (422 en PATCH)', async () => {
    let patchCount = 0;
    let refCount = 0;
    const { fetchFn, calls } = recordingFetch(({ url, method }) => {
      if (method === 'GET' && url.endsWith('/git/ref/heads/main')) {
        refCount += 1;
        return json({ object: { sha: refCount === 1 ? 'head1' : 'head2' } });
      }
      if (method === 'GET' && url.endsWith('/git/commits/head1')) return json({ tree: { sha: 'base-tree-1' } });
      if (method === 'GET' && url.endsWith('/git/commits/head2')) return json({ tree: { sha: 'base-tree-2' } });
      if (method === 'POST' && url.endsWith('/git/blobs')) return json({ sha: 'new-blob' });
      if (method === 'POST' && url.endsWith('/git/trees')) return json({ sha: 'new-tree' });
      if (method === 'POST' && url.endsWith('/git/commits')) return json({ sha: 'new-commit' });
      if (method === 'PATCH' && url.endsWith('/git/refs/heads/main')) {
        patchCount += 1;
        return patchCount === 1 ? json({ message: 'Update is not a fast forward' }, 422) : json({}, 200);
      }
      if (method === 'GET' && url.endsWith('/git/trees/new-tree?recursive=1')) return json({ tree: treeFixture });
      throw new Error(`unexpected ${method} ${url}`);
    });

    await commitChanges(
      { ...OPTS, fetchFn },
      { additions: [{ path: 'content/posts/a.md', bytes: new TextEncoder().encode('x') }], deletions: [] },
    );
    assert.equal(patchCount, 2);
    assert.equal(refCount, 2);
    const commitCalls = calls.filter((c) => c.method === 'POST' && c.url.endsWith('/git/commits'));
    assert.deepEqual(commitCalls[1].body.parents, ['head2']);
    assert.equal(commitCalls[1].body.tree, 'new-tree');
  });

  it('conflicto persistente: lanza GitHubApiError 422 tras 2 intentos', async () => {
    const { fetchFn, calls } = recordingFetch(({ url, method }) => {
      if (method === 'GET' && url.endsWith('/git/ref/heads/main')) return json({ object: { sha: 'head1' } });
      if (method === 'GET' && url.endsWith('/git/commits/head1')) return json({ tree: { sha: 'base-tree' } });
      if (method === 'POST' && url.endsWith('/git/blobs')) return json({ sha: 'blob' });
      if (method === 'POST' && url.endsWith('/git/trees')) return json({ sha: 'tree' });
      if (method === 'POST' && url.endsWith('/git/commits')) return json({ sha: 'commit' });
      if (method === 'PATCH' && url.endsWith('/git/refs/heads/main')) return json({ message: 'not fast forward' }, 422);
      throw new Error(`unexpected ${method} ${url}`);
    });
    await assert.rejects(
      () =>
        commitChanges(
          { ...OPTS, fetchFn },
          { additions: [{ path: 'content/posts/a.md', bytes: new Uint8Array([1]) }], deletions: [] },
        ),
      (err) => err instanceof GitHubApiError && err.status === 422,
    );
    assert.equal(calls.filter((c) => c.method === 'PATCH').length, 2);
  });
});

describe('fetchLatestCommit', () => {
  it('lee el último commit de la rama desde la API de commits', async () => {
    const { fetchFn, calls } = recordingFetch(() =>
      json([
        {
          sha: 'deadbeefcafe',
          commit: { message: 'content: update via /admin (1 added, 0 deleted)', author: { date: '2026-12-21T10:00:00Z' } },
        },
      ]),
    );
    const commit = await fetchLatestCommit({ ...OPTS, fetchFn });
    assert.equal(calls[0].url, 'https://api.github.com/repos/owner/repo/commits?sha=main&per_page=1');
    assert.deepEqual(commit, {
      sha: 'deadbeefcafe',
      message: 'content: update via /admin (1 added, 0 deleted)',
      date: '2026-12-21T10:00:00Z',
    });
  });

  it('devuelve null si la API no trae commits', async () => {
    const { fetchFn } = recordingFetch(() => json([]));
    assert.equal(await fetchLatestCommit({ ...OPTS, fetchFn }), null);
  });
});
