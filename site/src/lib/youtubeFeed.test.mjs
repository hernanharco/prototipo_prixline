// site/src/lib/youtubeFeed.test.mjs — fusión feed + selección de destacados.
// Run: node --test site/src/lib/youtubeFeed.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { featuredPositionOf, mergeFeedVideos } from './youtubeFeed.ts';

const video = (id, date, extra = {}) => ({
  videoId: id,
  title: `Video ${id}`,
  publishedAt: date,
  thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  url: `https://www.youtube.com/watch?v=${id}`,
  ...extra,
});

const feed = [
  video('aaaaaaaaaaa', '2026-10-03T08:00:00.000Z'),
  video('bbbbbbbbbbb', '2026-10-02T08:00:00.000Z'),
];

describe('featuredPositionOf', () => {
  it('normaliza valores válidos y todo lo demás a none', () => {
    assert.equal(featuredPositionOf('1'), '1');
    assert.equal(featuredPositionOf('3'), '3');
    assert.equal(featuredPositionOf('4'), 'none');
    assert.equal(featuredPositionOf('none'), 'none');
    assert.equal(featuredPositionOf(undefined), 'none');
    assert.equal(featuredPositionOf(2), 'none');
  });
});

describe('mergeFeedVideos', () => {
  it('preserva featuredPosition por videoId y añade none a los nuevos', () => {
    const existing = [
      video('bbbbbbbbbbb', '2026-10-02T08:00:00.000Z', { featuredPosition: '2', title: 'viejo título' }),
    ];
    const merged = mergeFeedVideos(feed, existing);
    assert.deepEqual(
      merged.map((v) => [v.videoId, v.featuredPosition]),
      [
        ['aaaaaaaaaaa', 'none'],
        ['bbbbbbbbbbb', '2'],
      ],
    );
    // El contenido del feed manda sobre el título guardado.
    assert.equal(merged[1].title, 'Video bbbbbbbbbbb');
  });

  it('conserva destacados que ya no están en la ventana del feed', () => {
    const existing = [
      video('zzzzzzzzzzz', '2025-01-01T00:00:00.000Z', { featuredPosition: '1' }),
      video('yyyyyyyyyyy', '2025-01-02T00:00:00.000Z', { featuredPosition: 'none' }),
    ];
    const merged = mergeFeedVideos(feed, existing);
    assert.deepEqual(
      merged.map((v) => [v.videoId, v.featuredPosition]),
      [
        ['aaaaaaaaaaa', 'none'],
        ['bbbbbbbbbbb', 'none'],
        ['zzzzzzzzzzz', '1'],
      ],
    );
    assert.ok(!merged.some((v) => v.videoId === 'yyyyyyyyyyy'), 'no destacado viejo se descarta');
  });

  it('sin videos previos (o basura) devuelve el feed con none', () => {
    for (const existing of [undefined, null, 'x', [{}], [{ videoId: 'corto' }]]) {
      const merged = mergeFeedVideos(feed, existing);
      assert.deepEqual(
        merged.map((v) => [v.videoId, v.featuredPosition]),
        [
          ['aaaaaaaaaaa', 'none'],
          ['bbbbbbbbbbb', 'none'],
        ],
      );
    }
  });

  it('aplica el límite al feed y ordena por fecha descendente', () => {
    const merged = mergeFeedVideos(feed, null, 1);
    assert.deepEqual(merged.map((v) => v.videoId), ['aaaaaaaaaaa']);
  });
});
