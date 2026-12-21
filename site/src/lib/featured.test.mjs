// site/src/lib/featured.test.mjs — selección de artículos de portada
// (elegidos a mano con `featured`/`featuredOrder`; fallback: 6 más recientes).
// Run: node --test site/src/lib/featured.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { selectLatestPosts } from './featured.ts';

const post = (slug, date, extra = {}) => ({
  id: slug,
  data: { date: new Date(date), ...extra },
});

const sample = [
  post('viejo', '2020-01-01'),
  post('nuevo', '2026-04-04'),
  post('medio', '2024-06-01'),
  post('elegido-b', '2021-01-01', { featured: true, featuredOrder: 2 }),
  post('elegido-a', '2019-01-01', { featured: true, featuredOrder: 1 }),
  post('elegido-sin-orden', '2018-01-01', { featured: true }),
];

describe('selectLatestPosts', () => {
  it('sin artículos marcados: últimos N por fecha descendente', () => {
    const plain = [post('a', '2020-01-01'), post('b', '2026-01-01'), post('c', '2024-01-01')];
    assert.deepEqual(selectLatestPosts(plain).map((p) => p.id), ['b', 'c', 'a']);
    assert.deepEqual(selectLatestPosts(plain, 2).map((p) => p.id), ['b', 'c']);
  });

  it('con artículos marcados: sólo los marcados, por featuredOrder y luego fecha', () => {
    assert.deepEqual(
      selectLatestPosts(sample).map((p) => p.id),
      ['elegido-a', 'elegido-b', 'elegido-sin-orden'],
    );
  });

  it('respeta el límite de 6 y tolera featured:false', () => {
    const many = [
      ...Array.from({ length: 8 }, (_, i) =>
        post(`p${i}`, `2026-01-0${i + 1}`, { featured: true, featuredOrder: i + 1 }),
      ),
      post('no-destacado', '2027-01-01', { featured: false, featuredOrder: 0 }),
    ];
    const out = selectLatestPosts(many);
    assert.equal(out.length, 6);
    assert.deepEqual(out.map((p) => p.id), ['p0', 'p1', 'p2', 'p3', 'p4', 'p5']);
  });
});
