// site/src/lib/youtubeSyncServer.test.mjs — T4 (spec S1 de odd/tasks/prixline-videos-sync.md)
// Handler del disparo manual POST /api/youtube-sync con fetch inyectado
// (GitHub + feed de YouTube; sin red real) y sin commits ante fallos.
// Run: node --test site/src/lib/youtubeSyncServer.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { handleYoutubeSync } from './youtubeSyncServer.ts';
import { feedUrl, USER_AGENT } from './youtubeFeed.ts';

const REPO = 'owner/repo';
const BRANCH = 'main';
const TOKEN = 'ghp_service-token_1';
const CHANNEL = 'UCabcdefghij1234567890ab'; // UC + 22 caracteres
const NOW = new Date('2026-06-01T12:00:00.000Z');

const VIDEOS_PATH = 'content/settings/videos.json';
const SITE_PATH = 'content/settings/site.json';

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const video = (id, date, extra = {}) => ({
  videoId: id,
  title: `Video ${id}`,
  publishedAt: date,
  thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  url: `https://www.youtube.com/watch?v=${id}`,
  ...extra,
});

// Guardado previo: 'bbbbbbbbbbb' destacado dentro de la ventana del feed,
// 'zzzzzzzzzzz' destacado FUERA de la ventana y 'yyyyyyyyyyy' fuera sin
// destacar (se debe descartar).
const existingVideos = {
  channelId: CHANNEL,
  sourceUrl: feedUrl(CHANNEL),
  fetchedAt: '2026-01-01T00:00:00.000Z',
  videos: [
    video('aaaaaaaaaaa', '2026-05-03T08:00:00.000Z', { featuredPosition: 'none' }),
    video('bbbbbbbbbbb', '2026-05-02T08:00:00.000Z', { featuredPosition: '2' }),
    video('yyyyyyyyyyy', '2025-01-02T00:00:00.000Z', { featuredPosition: 'none' }),
    video('zzzzzzzzzzz', '2025-01-01T00:00:00.000Z', { featuredPosition: '1' }),
  ],
};

const entry = (id, published, title) =>
  `<entry><yt:videoId>${id}</yt:videoId><title>${title}</title><published>${published}</published></entry>`;

const CHANNEL_B = 'UCzzzzzzzzzz1234567890zz'; // UC + 22 caracteres

const feedXml = (ids, channel = CHANNEL) =>
  `<?xml version="1.0" encoding="UTF-8"?>` +
  `<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/">` +
  `<link rel="alternate" href="https://www.youtube.com/channel/${channel}"/>` +
  ids.map((id, i) => entry(id, `2026-05-0${3 - i}T08:00:00+00:00`, `Título ${id}`)).join('') +
  `</feed>`;

const FEED_IDS = ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc'];

/**
 * Fake único para YouTube y la API Git de GitHub.
 * `videos`/`site` son los contenidos de los settings (null = archivo ausente);
 * `feed` puede ser un string (200 con ese body), { status } (HTTP error) o
 * { throw: Error } (red caída).
 */
function fakeFetch({ videos = existingVideos, site = null, feed = feedXml(FEED_IDS) } = {}) {
  const calls = [];
  const blobs = {
    'sha-videos': videos === null ? null : JSON.stringify(videos, null, 2),
    'sha-site': site === null ? null : JSON.stringify(site, null, 2),
  };
  const tree = [
    { path: 'content', mode: '040000', type: 'tree', sha: 't-content' },
    { path: 'content/settings', mode: '040000', type: 'tree', sha: 't-settings' },
    ...(blobs['sha-videos'] !== null
      ? [{ path: VIDEOS_PATH, mode: '100644', type: 'blob', sha: 'sha-videos' }]
      : []),
    ...(blobs['sha-site'] !== null
      ? [{ path: SITE_PATH, mode: '100644', type: 'blob', sha: 'sha-site' }]
      : []),
  ];

  const fetchFn = async (url, init = {}) => {
    const method = init.method ?? 'GET';
    const u = String(url);
    calls.push({
      url: u,
      method,
      body: init.body ? JSON.parse(init.body) : undefined,
      headers: init.headers,
    });

    if (u.startsWith('https://www.youtube.com/')) {
      if (feed && typeof feed === 'object' && 'throw' in feed) throw feed.throw;
      if (feed && typeof feed === 'object' && 'status' in feed) {
        return new Response('upstream error', { status: feed.status });
      }
      return new Response(feed, { status: 200, headers: { 'content-type': 'application/atom+xml' } });
    }

    if (method === 'GET' && u.endsWith('/git/trees/main?recursive=1')) return json({ tree });
    const blobMatch = /\/git\/blobs\/([^/?]+)$/.exec(u);
    if (method === 'GET' && blobMatch) {
      const content = blobs[blobMatch[1]];
      if (content === undefined || content === null) return json({ message: 'Not Found' }, 404);
      return json({ content: Buffer.from(content).toString('base64'), encoding: 'base64' });
    }
    if (method === 'GET' && u.endsWith('/git/ref/heads/main')) return json({ object: { sha: 'head1' } });
    if (method === 'GET' && u.endsWith('/git/commits/head1')) return json({ tree: { sha: 'base-tree' } });
    if (method === 'POST' && u.endsWith('/git/blobs')) return json({ sha: 'new-blob' });
    if (method === 'POST' && u.endsWith('/git/trees')) return json({ sha: 'new-tree' });
    if (method === 'POST' && u.endsWith('/git/commits')) return json({ sha: 'new-commit' });
    if (method === 'PATCH' && u.endsWith('/git/refs/heads/main')) return json({}, 200);
    if (method === 'GET' && u.endsWith('/git/trees/new-tree?recursive=1')) return json({ tree });
    throw new Error(`unexpected ${method} ${u}`);
  };

  return { fetchFn, calls };
}

const post = () => new Request('http://localhost/api/youtube-sync', { method: 'POST' });
const get = () => new Request('http://localhost/api/youtube-sync', { method: 'GET' });

const opts = (fetchFn, overrides = {}) => ({
  repo: REPO,
  branch: BRANCH,
  token: TOKEN,
  fetchFn,
  now: NOW,
  ...overrides,
});

const commitsOf = (calls) => calls.filter((c) => c.method === 'POST' && c.url.endsWith('/git/commits'));
const writesOf = (calls) => calls.filter((c) => c.method === 'POST' && c.url.endsWith('/git/blobs'));

describe('éxito (T4/S1)', () => {
  it('lee el feed, preserva destacados y hace UN commit de videos.json', async () => {
    const { fetchFn, calls } = fakeFetch();
    const res = await handleYoutubeSync(post(), opts(fetchFn));

    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /application\/json/);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.count, 4); // 3 del feed + destacado fuera de la ventana
    assert.equal(body.fetchedAt, NOW.toISOString());

    // Feed pedido con el user-agent del módulo y el channelId de los ajustes.
    const feedCall = calls.find((c) => c.url.startsWith('https://www.youtube.com/'));
    assert.equal(feedCall.url, feedUrl(CHANNEL));
    assert.equal(feedCall.headers['user-agent'], USER_AGENT);

    // Un único commit, sin borrados, con el mensaje del sync.
    assert.equal(commitsOf(calls).length, 1);
    assert.equal(writesOf(calls).length, 1);
    assert.equal(commitsOf(calls)[0].body.message, 'content: sync YouTube videos (4)');
    const treeCall = calls.find((c) => c.method === 'POST' && c.url.endsWith('/git/trees'));
    assert.deepEqual(treeCall.body.tree, [
      { path: VIDEOS_PATH, mode: '100644', type: 'blob', sha: 'new-blob' },
    ]);

    // Contenido escrito: JSON + '\n', con el contrato S6.
    const written = Buffer.from(writesOf(calls)[0].body.content, 'base64').toString('utf8');
    assert.ok(written.endsWith('\n'));
    const data = JSON.parse(written);
    assert.equal(data.channelId, CHANNEL);
    assert.equal(data.sourceUrl, feedUrl(CHANNEL));
    assert.equal(data.fetchedAt, NOW.toISOString());
    assert.deepEqual(
      data.videos.map((v) => [v.videoId, v.featuredPosition]),
      [
        ['aaaaaaaaaaa', 'none'],
        ['bbbbbbbbbbb', '2'],
        ['ccccccccccc', 'none'],
        ['zzzzzzzzzzz', '1'],
      ],
      'preserva destacados y descarta el no destacado fuera de la ventana',
    );
    assert.ok(!data.videos.some((v) => v.videoId === 'yyyyyyyyyyy'));
  });

  it('site.json (live.channelId) manda sobre el channelId viejo de videos.json', async () => {
    const { fetchFn, calls } = fakeFetch({
      videos: existingVideos,
      site: { live: { channelId: CHANNEL_B } },
      feed: feedXml(FEED_IDS, CHANNEL_B),
    });
    const res = await handleYoutubeSync(post(), opts(fetchFn));
    assert.equal(res.status, 200);
    const feedCall = calls.find((c) => c.url.startsWith('https://www.youtube.com/'));
    assert.equal(feedCall.url, feedUrl(CHANNEL_B));
    const written = Buffer.from(writesOf(calls)[0].body.content, 'base64').toString('utf8');
    const data = JSON.parse(written);
    assert.equal(data.channelId, CHANNEL_B);
    assert.equal(data.sourceUrl, feedUrl(CHANNEL_B));
  });

  it('usa site.json (live.channelId) como fallback cuando videos.json no trae channelId', async () => {
    const { fetchFn, calls } = fakeFetch({
      videos: { ...existingVideos, channelId: undefined },
      site: { live: { channelId: CHANNEL } },
    });
    const res = await handleYoutubeSync(post(), opts(fetchFn));
    assert.equal(res.status, 200);
    const written = Buffer.from(writesOf(calls)[0].body.content, 'base64').toString('utf8');
    assert.equal(JSON.parse(written).channelId, CHANNEL);
  });
});

describe('contrato de errores (sin commit)', () => {
  it('GET responde 405 method_not_allowed', async () => {
    const { fetchFn, calls } = fakeFetch();
    const res = await handleYoutubeSync(get(), opts(fetchFn));
    assert.equal(res.status, 405);
    assert.match(res.headers.get('content-type'), /application\/json/);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await res.json(), { error: 'method_not_allowed' });
    assert.equal(calls.length, 0, 'no toca GitHub ni el feed');
  });

  it('sin token (o inválido) responde 503 sync_not_configured', async () => {
    for (const token of [undefined, '', '  ', 'bad token!', null]) {
      const { fetchFn, calls } = fakeFetch();
      const res = await handleYoutubeSync(post(), opts(fetchFn, { token }));
      assert.equal(res.status, 503, `token=${String(token)}`);
      const body = await res.json();
      assert.equal(body.error, 'sync_not_configured');
      assert.match(body.message, /KEYSTATIC_GITHUB_SERVICE_TOKEN/);
      assert.equal(calls.length, 0, 'no hace ninguna llamada');
    }
  });

  it('feed con HTTP 500 responde 502 feed_failed sin commit', async () => {
    const { fetchFn, calls } = fakeFetch({ feed: { status: 500 } });
    const res = await handleYoutubeSync(post(), opts(fetchFn));
    assert.equal(res.status, 502);
    assert.deepEqual(await res.json(), { error: 'feed_failed' });
    assert.equal(commitsOf(calls).length, 0);
    assert.equal(calls.filter((c) => c.method === 'PATCH').length, 0);
  });

  it('feed que lanza (red caída) responde 502 feed_failed sin commit', async () => {
    const { fetchFn, calls } = fakeFetch({ feed: { throw: new Error('ECONNRESET') } });
    const res = await handleYoutubeSync(post(), opts(fetchFn));
    assert.equal(res.status, 502);
    assert.deepEqual(await res.json(), { error: 'feed_failed' });
    assert.equal(commitsOf(calls).length, 0);
  });

  it('feed sin entries válidos responde 502 feed_invalid con message', async () => {
    const { fetchFn, calls } = fakeFetch({ feed: '<html>not a feed</html>' });
    const res = await handleYoutubeSync(post(), opts(fetchFn));
    assert.equal(res.status, 502);
    const body = await res.json();
    assert.equal(body.error, 'feed_invalid');
    assert.ok(typeof body.message === 'string' && body.message.length > 0);
    assert.equal(commitsOf(calls).length, 0);
  });

  it('sin channelId válido en videos.json ni site.json responde 422 sin commit', async () => {
    const { fetchFn, calls } = fakeFetch({
      videos: { ...existingVideos, channelId: 'no-valido' },
      site: { live: {} },
    });
    const res = await handleYoutubeSync(post(), opts(fetchFn));
    assert.equal(res.status, 422);
    assert.deepEqual(await res.json(), { error: 'channel_id_unavailable' });
    assert.equal(commitsOf(calls).length, 0);
    assert.ok(!calls.some((c) => c.url.startsWith('https://www.youtube.com/')), 'no pide el feed');
  });

  it('error de GitHub al leer el árbol responde 502 github_failed con message', async () => {
    const { fetchFn, calls } = fakeFetch();
    const failing = async (url, init = {}) => {
      if (String(url).endsWith('/git/trees/main?recursive=1')) {
        return json({ message: 'Bad credentials' }, 401);
      }
      return fetchFn(url, init);
    };
    const res = await handleYoutubeSync(post(), opts(failing));
    assert.equal(res.status, 502);
    const body = await res.json();
    assert.equal(body.error, 'github_failed');
    assert.match(body.message, /Bad credentials/);
    assert.equal(commitsOf(calls).length, 0);
  });

  it('error de GitHub al commitear responde 502 github_failed', async () => {
    const { fetchFn } = fakeFetch();
    const failing = async (url, init = {}) => {
      const u = String(url);
      const method = init.method ?? 'GET';
      if (method === 'POST' && u.endsWith('/git/commits')) return json({ message: 'Server Error' }, 500);
      return fetchFn(url, init);
    };
    const res = await handleYoutubeSync(post(), opts(failing));
    assert.equal(res.status, 502);
    const body = await res.json();
    assert.equal(body.error, 'github_failed');
    assert.match(body.message, /Server Error/);
  });
});
