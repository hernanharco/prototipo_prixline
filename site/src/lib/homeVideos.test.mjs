// site/src/lib/homeVideos.test.mjs — banda de la portada: 3 recientes
// publicados + 3 destacados elegidos en el CMS, con relleno y descarte de
// entradas inválidas (S2–S5 de odd/tasks/prixline-videos-sync.md).
// Run: node --test site/src/lib/homeVideos.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { selectHomeVideos } from './homeVideos.ts';

const video = (id, date, extra = {}) => ({
  videoId: id,
  title: `Video ${id}`,
  publishedAt: date,
  thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
  url: `https://www.youtube.com/watch?v=${id}`,
  ...extra,
});

// 8 vídeos válidos, de más reciente (i=0, 2026-01-08) a más antiguo (i=7).
const sample = Array.from({ length: 8 }, (_, i) =>
  video(`vid${String(i).padStart(8, '0')}`, `2026-01-${String(8 - i).padStart(2, '0')}T00:00:00.000Z`),
);

describe('selectHomeVideos', () => {
  it('sin destacados: los 6 más recientes en orden de fecha descendente', () => {
    const out = selectHomeVideos(sample);
    assert.equal(out.length, 6);
    assert.deepEqual(
      out.map((v) => v.videoId),
      sample.slice(0, 6).map((v) => v.videoId),
    );
    // Una posición 'none' explícita tampoco cuenta como destacado.
    const withNone = sample.map((v, i) => (i === 7 ? { ...v, featuredPosition: 'none' } : v));
    assert.deepEqual(
      selectHomeVideos(withNone).map((v) => v.videoId),
      sample.slice(0, 6).map((v) => v.videoId),
    );
  });

  it('con 3 destacados: 3 recientes arriba y 3 destacados abajo por posición', () => {
    const featured = [
      video('featured001', '2023-01-01T00:00:00.000Z', { featuredPosition: '1' }),
      video('featured002', '2025-06-01T00:00:00.000Z', { featuredPosition: '2' }),
      video('featured003', '2024-05-01T00:00:00.000Z', { featuredPosition: '3' }),
    ];
    const out = selectHomeVideos([...sample, ...featured]);
    assert.equal(out.length, 6);
    // Fila superior: los 3 más recientes (los destacados son todos más viejos).
    assert.deepEqual(
      out.slice(0, 3).map((v) => v.videoId),
      sample.slice(0, 3).map((v) => v.videoId),
    );
    // Fila inferior: por posición 1→2→3 (no por fecha: '1' es el más viejo).
    assert.deepEqual(
      out.slice(3).map((v) => v.videoId),
      ['featured001', 'featured002', 'featured003'],
    );
  });

  it('destacado dentro del top 3 no se duplica y se completa con el siguiente reciente', () => {
    // sample[1] (2º más reciente) es también el destacado '1'.
    const topFeatured = sample.map((v, i) => (i === 1 ? { ...v, featuredPosition: '1' } : v));
    const out = selectHomeVideos(topFeatured);
    assert.deepEqual(
      out.map((v) => v.videoId),
      sample.slice(0, 6).map((v) => v.videoId),
    );
    assert.equal(out.filter((v) => v.videoId === sample[1].videoId).length, 1);

    // Con otro destacado más viejo ('2'), la fila inferior es: ese + relleno.
    const withOlder = topFeatured.map((v, i) =>
      i === 7 ? { ...v, featuredPosition: '2' } : v,
    );
    const filled = selectHomeVideos(withOlder);
    assert.deepEqual(
      filled.map((v) => v.videoId),
      [sample[0].videoId, sample[1].videoId, sample[2].videoId, sample[7].videoId, sample[3].videoId, sample[4].videoId],
    );
    assert.equal(filled.filter((v) => v.videoId === sample[1].videoId).length, 1);
  });

  it('destacado fuera de la ventana reciente aparece igual en la fila inferior', () => {
    // El más antiguo de los 8 (fuera de las 6 tarjetas por recencia).
    const out = selectHomeVideos(
      sample.map((v, i) => (i === 7 ? { ...v, featuredPosition: '3' } : v)),
    );
    assert.equal(out.length, 6);
    assert.deepEqual(
      out.map((v) => v.videoId),
      [sample[0].videoId, sample[1].videoId, sample[2].videoId, sample[7].videoId, sample[3].videoId, sample[4].videoId],
    );
    assert.equal(out[3].videoId, sample[7].videoId);
  });

  it('posiciones inválidas y entradas inválidas se ignoran', () => {
    const messy = [
      null,
      'nope',
      { videoId: 'xxxx' },
      video('bad0000001', 'not-a-date'),
      { ...video('bad0000002', '2026-01-05T00:00:00.000Z'), title: '' },
      ...sample.slice(0, 4),
      // Posiciones fuera de '1'..'3': cuentan como 'none' (ni destacados
      // ni fuera del relleno por recencia).
      video('old0000001', '2022-01-01T00:00:00.000Z', { featuredPosition: '4' }),
      video('old0000002', '2021-01-01T00:00:00.000Z', { featuredPosition: '99' }),
    ];
    const out = selectHomeVideos(messy);
    // 4 válidos → 3 recientes + 1 de relleno; los inválidos no aparecen.
    assert.deepEqual(
      out.map((v) => v.videoId),
      sample.slice(0, 4).map((v) => v.videoId),
    );
    // Si '4'/99' se trataran como destacado, el 4º sería el más viejo.
    assert.equal(out.length, 4);
  });

  it('lista vacía (o no-array) → []', () => {
    assert.deepEqual(selectHomeVideos([]), []);
    assert.deepEqual(selectHomeVideos(undefined), []);
    assert.deepEqual(selectHomeVideos([null, {}, { videoId: 'xx' }]), []);
  });
});
